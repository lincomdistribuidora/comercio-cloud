import test from "node:test";
import assert from "node:assert/strict";
import "fake-indexeddb/auto";
import { DEMO_ACTIONS, DEMO_TEMPLATES, MAX_DEMO_STEPS, makeDemoStep, makeStudioDemo, normalizeStudioDemo, studioDemoDuration, studioDemoFrame, studioDemoSegments, studioDemoCues, studioDemoSale } from "../src/domain/studioDemo.js";
import { createBlankStudioProject, createStudioProject, makeScene, normalizeStudioProject, portableStudioProject, sceneNeedsMedia, sceneSeconds } from "../src/domain/orbitStudio.js";
import { normalizeStudioTimeline } from "../src/domain/studioTimeline.js";
import { drawStudioFrame } from "../src/application/orbitStudioRender.js";
import { prepareStudioTracks, trackSceneLength } from "../src/application/studioTimelineAudio.js";
import { readStudioProject, writeStudioProject } from "../src/application/orbitStudioStorage.js";

test("every demonstration template has independent local screen states with exact time boundaries",()=>{
  for(const [key,model] of Object.entries(DEMO_TEMPLATES)){
    const demo=makeStudioDemo(key),other=makeStudioDemo(key);
    assert.deepEqual(demo.steps.map(step=>step.action),model.actions);
    assert.notEqual(demo.steps[0].id,other.steps[0].id);
    const segments=studioDemoSegments(demo);
    assert.equal(segments[0].start,0);
    assert.equal(segments.at(-1).end,studioDemoDuration(demo));
    segments.forEach((item,index)=>{
      assert.equal(studioDemoFrame(demo,item.start).action,item.action);
      assert.equal(studioDemoFrame(demo,item.start+.25).index,index);
      assert.equal(studioDemoFrame(demo,item.end-.01).action,item.action);
      if(index)assert.equal(item.start,segments[index-1].end);
    });
    assert.equal(studioDemoFrame(demo,180).action,model.actions.at(-1));
  }
});

test("import clamps unsafe values, duplicate IDs, quantity and sequence to local limits",()=>{
  const demo=normalizeStudioDemo({theme:"invalid",stock:3,quantity:22,priceCents:-8,editedPriceCents:1e12,
    productName:"x".repeat(1000),pageTitle:"a".repeat(200),cardContent:"b".repeat(1000),
    payment:"outside",steps:Array.from({length:100},()=>({id:"duplicate",action:"__proto__",seconds:1000}))});
  assert.equal(demo.theme,"dark");
  assert.equal(demo.quantity,3);
  assert.equal(demo.priceCents,1);
  assert.equal(demo.editedPriceCents,999999);
  assert.equal(demo.productName.length,60);
  assert.equal(demo.pageTitle.length,65);
  assert.equal(demo.cardContent.length,360);
  assert.equal(demo.steps.length,MAX_DEMO_STEPS);
  assert.equal(studioDemoDuration(demo),180);
  assert.equal(new Set(demo.steps.map(item=>item.id)).size,MAX_DEMO_STEPS);
  assert.ok(demo.steps.every(item=>item.seconds>=1&&item.action==="productsClosed"));
  assert.equal(demo.payment,"Pix");
});

test("reordering and editing durations gives deterministic frames and caption intervals",()=>{
  const demo=normalizeStudioDemo({...makeStudioDemo(),steps:[{...makeDemoStep("openCustom"),seconds:2.5,text:"Abra o card."},{...makeDemoStep("closeCustom"),seconds:3.2,text:"Recolha."}]});
  const cues=studioDemoCues(demo);
  assert.deepEqual(cues.map(({start,end,text})=>({start,end,text})),[{start:0,end:2.5,text:"Abra o card."},{start:2.5,end:5.7,text:"Recolha."}]);
  assert.equal(studioDemoFrame(demo,2.5).action,"closeCustom");
  const reordered=normalizeStudioDemo({...demo,steps:[...demo.steps].reverse()});
  assert.equal(studioDemoFrame(reordered,2.5).action,"closeCustom");
  assert.equal(studioDemoFrame(reordered,3.2).action,"openCustom");
  assert.equal(studioDemoDuration(reordered),5.7);
  const chained=normalizeStudioDemo({...demo,steps:[makeDemoStep("saveEdit"),makeDemoStep("addItem"),makeDemoStep("saveProduct"),makeDemoStep("openSale")]});
  assert.equal(studioDemoFrame(chained,chained.steps[0].seconds).editedBefore,true);
  assert.equal(studioDemoFrame(chained,studioDemoDuration(chained)).editedBefore,false);
});

test("simulated seller totals and stock are integer cents with no tenant reads or writes",()=>{
  const demo=normalizeStudioDemo({...makeStudioDemo("sale"),priceCents:350,stock:15,quantity:5});
  assert.deepEqual(studioDemoSale(demo,5,false),{quantity:5,stock:10,total:1750,paid:0,remaining:1750});
  assert.deepEqual(studioDemoSale(demo,5,true),{quantity:5,stock:10,total:1750,paid:1750,remaining:0});
  assert.equal(studioDemoSale(demo,400).quantity,15);
  assert.equal(studioDemoSale(demo,0).total,0);
});

test("generated scenes extend duration without consuming their retained original screenshot or voice tracks",async()=>{
  const original=new Blob(["original"],{type:"video/webm"}),demo=makeStudioDemo("sale");
  const scene={...makeScene(),layout:"generatedScreen",demo,duration:2,media:original,mediaType:"video",mediaSeconds:100,timeline:normalizeStudioTimeline({originalAudio:true,mode:"none"})};
  const project=normalizeStudioProject({...createBlankStudioProject(),scenes:[scene]});
  const item=project.scenes[0];
  assert.equal(sceneSeconds(item),studioDemoDuration(demo));
  assert.equal(sceneNeedsMedia(item),false);
  assert.equal(trackSceneLength(item,[],0),studioDemoDuration(demo));
  const tracks=await prepareStudioTracks(item,project,{decodeAudioData:()=>{throw Error("Retained original audio must not be decoded");}},()=>{throw Error("No narration requested");});
  assert.deepEqual(tracks,[]);
  assert.equal(await item.media.text(),"original");
  assert.equal(sceneSeconds({...item,layout:"screen"}),100);
  const portable=normalizeStudioProject(JSON.parse(JSON.stringify(portableStudioProject(project))));
  assert.deepEqual(portable.scenes[0].demo,demo);
  assert.equal(portable.scenes[0].media,null);
  await writeStudioProject("studio-demo-persistence",project);
  const loaded=normalizeStudioProject(await readStudioProject("studio-demo-persistence"));
  assert.deepEqual(loaded.scenes[0].demo,demo);
  assert.equal(await loaded.scenes[0].media.text(),"original");
  const legacy=normalizeStudioProject(createStudioProject());
  assert.equal(legacy.scenes.filter(sceneNeedsMedia).length,6);
  assert.ok(legacy.scenes.every(item=>!item.demo));
});

test("generated frame renderer paints every action and both layouts without a media element",()=>{
  const texts=[];let mediaCalls=0;
  const ctx=new Proxy({measureText:value=>({width:String(value).length*8}),fillText:value=>texts.push(value),drawImage:()=>mediaCalls++},
    {get:(obj,key)=>obj[key]??(()=>{}),set:(obj,key,val)=>{obj[key]=val;return true;}});
  const canvas={width:1280,height:720,getContext:()=>ctx},project=createBlankStudioProject();
  for(const theme of ["dark","light"]){
    for(const layout of ["generatedScreen","generatedCoaching"]){
      for(const action of Object.keys(DEMO_ACTIONS)){
        texts.length=0;
        const demo=normalizeStudioDemo({...makeStudioDemo(),theme,productName:"Produto teste",cardTitle:"Teste do card",steps:[makeDemoStep(action)]});
        const scene={...makeScene(),layout,demo};
        drawStudioFrame(canvas,project,scene,.01);
        drawStudioFrame(canvas,project,scene,studioDemoDuration(demo)*.9);
        assert.ok(texts.includes("DEMONSTRAÇÃO GERADA"));
        assert.ok(texts.some(value=>value.includes("SIMULAÇÃO")));
        if(action==="openCustom")assert.ok(texts.includes("Teste do card"));
        if(action==="saveProduct")assert.ok(texts.includes("Produto cadastrado na simulação."));
        if(action==="confirmSale")assert.ok(texts.some(value=>value.startsWith("Venda registrada na simulação")));
      }
    }
  }
  assert.equal(mediaCalls,0);
});
