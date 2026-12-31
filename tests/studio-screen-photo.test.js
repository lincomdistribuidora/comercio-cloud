import test from "node:test";
import assert from "node:assert/strict";
import { captureStudioScreenImage } from "../src/application/orbitStudioMedia.js";

function installCapture({width=320,height=180,blob=new Blob(["png"],{type:"image/png"}),getStream}={}){
  const originals=["navigator","document"].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]);
  const track={readyState:"live",stop(){this.readyState="ended";}};
  const stream={getTracks:()=>[track],getVideoTracks:()=>[track]};
  const video={readyState:2,videoWidth:width,videoHeight:height,pause(){},srcObject:null};
  let options,drawn=false;
  const canvas={getContext:()=>({drawImage(source){assert.equal(source,video);drawn=true;}}),toBlob(callback,type){assert.equal(type,"image/png");assert.equal(track.readyState,"ended");callback(blob);}};
  Object.defineProperty(globalThis,"navigator",{configurable:true,value:{mediaDevices:{getDisplayMedia:async config=>{options=config;return getStream?getStream(stream):stream;}}}});
  Object.defineProperty(globalThis,"document",{configurable:true,value:{createElement:tag=>tag==="video"?video:canvas}});
  return {track,video,canvas,options:()=>options,drawn:()=>drawn,restore(){
    for(const [key,descriptor] of originals){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}
  }};
}
test("screen photo requests no audio, preserves source dimensions, releases sharing before encoding",async()=>{
  const env=installCapture();
  try{
    const file=await captureStudioScreenImage();
    assert.deepEqual(env.options(),{video:true,audio:false});
    assert.equal(file.name,"foto-tela-orbita.png");assert.equal(file.type,"image/png");
    assert.equal(env.canvas.width,320);assert.equal(env.canvas.height,180);assert.equal(env.drawn(),true);
    assert.equal(env.track.readyState,"ended");assert.equal(env.video.srcObject,null);
  }finally{env.restore();}
});
test("invalid image or dimensions never leave screen sharing active",async()=>{
  for(const settings of [{width:0},{blob:null}]){
    const env=installCapture(settings);
    try{
      await assert.rejects(captureStudioScreenImage());
      assert.equal(env.track.readyState,"ended");assert.equal(env.video.srcObject,null);
    }finally{env.restore();}
  }
});
test("cancellation while choosing source releases the eventual stream",async()=>{
  const controller=new AbortController();
  let resolve;
  const env=installCapture({getStream:stream=>new Promise(done=>{resolve=()=>done(stream);})});
  try{
    const result=captureStudioScreenImage({signal:controller.signal});
    controller.abort();resolve();
    await assert.rejects(result,{name:"AbortError"});assert.equal(env.track.readyState,"ended");
    assert.equal(env.drawn(),false);
  }finally{env.restore();}
});
