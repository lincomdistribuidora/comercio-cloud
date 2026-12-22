import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp,readFile,rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { studioFfmpegAvailable,transcodeStudioVideo,validateStudioVideoProbe } from "../server/studioVideoExport.js";
import { getStudioVideoContainer,studioDurationMatches } from "../src/application/orbitStudioVideoFile.js";

test("studio video identifies real containers and rejects short recordings", async()=>{
  assert.equal(await getStudioVideoContainer(new Blob([Uint8Array.from([26,69,223,163])])),"webm");
  assert.equal(await getStudioVideoContainer(new Blob([Uint8Array.from([0,0,0,24]),"ftypisom"])),"mp4");
  assert.equal(await getStudioVideoContainer(new Blob(["fake video"])) ,null);
  assert.equal(studioDurationMatches(1.45,94),false);
  assert.equal(studioDurationMatches(94.15,94),true);
  const probe={streams:[{codec_type:"video",codec_name:"h264",pix_fmt:"yuv420p"}],format:{duration:"1.45"}};
  assert.throws(()=>validateStudioVideoProbe(probe,94,false),/duração/);
  probe.format.duration="94.15";
  assert.throws(()=>validateStudioVideoProbe(probe,94,true),/AAC/);
  assert.equal(validateStudioVideoProbe(probe,94,false),94.15);
});
test("local FFmpeg exports real decodable H.264/AAC MP4",async t=>{
  if(!await studioFfmpegAvailable()){t.skip("FFmpeg/FFprobe not installed");return;}
  const dir=await mkdtemp(join(tmpdir(),"orbita-test-"));
  try{
    const source=join(dir,"capture.webm"),dest=join(dir,"video.mp4");
    execFileSync("ffmpeg",["-hide_banner","-v","error","-f","lavfi","-i","color=c=blue:s=320x180:r=24","-f","lavfi","-i","sine=frequency=440:sample_rate=48000","-t","2","-c:v","libvpx","-c:a","libopus",source]);
    const duration=await transcodeStudioVideo(source,dest,{expectedSeconds:2,hasAudio:true});
    assert.ok(duration>=1.9&&duration<=2.5);
    assert.equal(await getStudioVideoContainer(new Blob([await readFile(dest)])),"mp4");
    execFileSync("ffmpeg",["-hide_banner","-v","error","-xerror","-i",dest,"-f","null","-"]);
    await assert.rejects(transcodeStudioVideo(source,dest,{expectedSeconds:94,hasAudio:true}),/duração/);
  }finally{await rm(dir,{recursive:true,force:true});}
});
