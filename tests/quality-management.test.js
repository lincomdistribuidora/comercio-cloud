import test from "node:test";
import assert from "node:assert/strict";
import { ISO_9001_EDITION, QUALITY_SECTIONS, validateQualityProfile } from "../functions/src/domain/qualityManagement.js";
test("modelo de qualidade usa edição ISO 9001:2015 e cobre os sete grupos",()=>{assert.equal(ISO_9001_EDITION,"ISO 9001:2015");assert.equal(QUALITY_SECTIONS.length,7);});
test("perfil permite personalização por porte e segmento sem campos arbitrários ilimitados",()=>{const p=validateQualityProfile({organization:"Empresa",vision:"Visão",mission:"Missão",values:["Ética"],processes:[{name:"Compras",status:"active",inputs:"Solicitação"}],customFields:[{label:"Unidade",type:"select",options:["Matriz","Filial"]}]});assert.equal(p.organization,"Empresa");assert.equal(p.processes[0].name,"Compras");assert.equal(p.customFields[0].type,"select");assert.equal(p.standard,"ISO 9001:2015");});
test("limita quantidade de processos e campos personalizados",()=>{const p=validateQualityProfile({processes:Array.from({length:250},(_,i)=>({name:String(i)})),customFields:Array.from({length:120},(_,i)=>({label:String(i)}))});assert.equal(p.processes.length,200);assert.equal(p.customFields.length,100);});
