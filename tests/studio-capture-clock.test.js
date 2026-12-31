import test from "node:test";
import assert from "node:assert/strict";
import { createStudioCaptureClock, STUDIO_CAPTURE_LIMIT_MS } from "../src/application/studioCaptureClock.js";

function fakeClock(){
  let time=0,id=0,limitCalls=0;
  const timers=new Map();
  const clock=createStudioCaptureClock({
    now:()=>time,limit:1000,onLimit:()=>limitCalls++,
    schedule:(callback,delay)=>{timers.set(++id,{callback,at:time+delay});return id;},
    cancel:handle=>timers.delete(handle),
  });
  return {clock,timers,limitCalls:()=>limitCalls,advance(ms){
    const end=time+ms;
    for(const [key,job] of timers){
      if(job.at<=end){time=job.at;timers.delete(key);job.callback();}
    }
    time=end;
  }};
}
test("only active capture time is counted; multiple pauses preserve remaining limit",()=>{
  const {clock,advance,timers,limitCalls}=fakeClock();
  assert.equal(STUDIO_CAPTURE_LIMIT_MS,175000);
  clock.resume();advance(250);clock.pause();advance(10000);
  assert.equal(clock.elapsed(),250);assert.equal(timers.size,0);
  clock.resume();clock.resume();advance(500);clock.pause();clock.pause();
  advance(60000);assert.equal(clock.elapsed(),750);assert.equal(limitCalls(),0);
  clock.resume();advance(249);assert.equal(limitCalls(),0);
  advance(1);assert.equal(limitCalls(),1);
  assert.equal(clock.finish(),1);assert.equal(timers.size,0);
});
test("finalizing while paused keeps elapsed time and prevents restarting",()=>{
  const {clock,advance,timers,limitCalls}=fakeClock();
  clock.resume();advance(345);clock.pause();advance(5000);
  assert.equal(clock.finish(),.345);
  clock.resume();advance(10000);
  assert.equal(clock.finish(),.345);assert.equal(timers.size,0);assert.equal(limitCalls(),0);
});
