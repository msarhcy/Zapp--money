import crypto from "crypto"; const wait=(ms)=>new Promise((r)=>setTimeout(r,ms));
export async function processPayment(){await wait(180+Math.random()*220);return Math.random()<0.06?{ok:false,status:"FAILED",reason:"CHAIN_CONGESTION"}:{ok:true,status:"PENDING",externalId:`ctx_${crypto.randomUUID()}`};}
export async function verifyStatus(){await wait(90);return {status:Math.random()<0.92?"CONFIRMED":"PENDING"};}
export async function handleWebhook(event){return {valid:true,normalized:event};}
