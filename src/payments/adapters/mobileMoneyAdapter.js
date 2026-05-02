import crypto from "crypto"; const wait=(ms)=>new Promise((r)=>setTimeout(r,ms));
export async function processPayment(){await wait(100+Math.random()*160);return Math.random()<0.1?{ok:false,status:"FAILED",reason:"MOMO_UNAVAILABLE"}:{ok:true,status:Math.random()<0.1?"PARTIAL":"PENDING",externalId:`momo_${crypto.randomUUID()}`};}
export async function verifyStatus(){await wait(70);return {status:Math.random()<0.87?"CONFIRMED":"PENDING"};}
export async function handleWebhook(event){return {valid:true,normalized:event};}
