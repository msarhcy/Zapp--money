import crypto from "crypto";

export class ValidatorNetwork {
  constructor(validators = []) {
    this.validators = validators.length ? validators : [
      { id: "v-us-1", region: "us-east", reliability: 0.99, stake: 40 },
      { id: "v-eu-1", region: "eu-west", reliability: 0.98, stake: 35 },
      { id: "v-ap-1", region: "ap-south", reliability: 0.97, stake: 30 },
      { id: "v-us-2", region: "us-east", reliability: 0.95, stake: 25 },
    ];
  }

  verify(proposal) {
    return this.validators.map((v) => {
      const material = `${proposal.proposalId}|${proposal.hash}|${v.id}|${v.region}`;
      const signature = crypto.createHash("sha256").update(material).digest("hex");
      const valid = Number(proposal.amount || 0) >= 0 && !!proposal.hash;
      const weight = v.reliability * v.stake;
      return { validatorId: v.id, region: v.region, valid, weight, signature };
    });
  }

  totalWeight() { return this.validators.reduce((a, v) => a + (v.reliability * v.stake), 0); }
}

export const validatorNetwork = new ValidatorNetwork();
