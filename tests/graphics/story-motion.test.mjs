import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {StoryMotion} from '../../Biblioteca.Web/Frontend/cinematics.js';

test('approved 60 Hz trajectory remains unchanged through reversal',()=>{
 const expected=JSON.parse(readFileSync(new URL('./approved-motion-60hz.json',import.meta.url)));
 const motion=new StoryMotion();motion.reset(0);
 expected.forEach((position,i)=>assert.equal(motion.advance(i<90?.8:.12,1/60),position));
});
test('progress uses elapsed seconds at low frame rates',()=>{
 for(const hz of [60,30,10,2]){
  const motion=new StoryMotion();motion.reset(0);
  let seconds=0;
  while(motion.position!==.8&&seconds<3){
   const previous=motion.position;
   motion.advance(.8,1/hz);seconds+=1/hz;
   assert.ok(Math.abs(motion.position-previous)<=1.32/hz+1e-12);
  }
  assert.equal(motion.position,.8,'must settle at '+hz+' Hz');
  assert.ok(seconds<=2.1);
 }
});
