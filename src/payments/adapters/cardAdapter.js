import crypto from "crypto"; const wait=(ms)=>new Promise((r)=>setTimeout(r,ms));
export async function processPayment(){await wait(80+Math.random()*140);return Math.random()<0.12?{ok:false,status:"FAILED",reason:"DECLINED"}:{ok:true,status:"PENDING",externalId:`crd_${crypto.randomUUID()}`};}
export async function verifyStatus(){await wait(40);return {status:Math.random()<0.88?"CONFIRMED":"PENDING"};}
export async function handleWebhook(event){return {valid:true,normalized:event};}
