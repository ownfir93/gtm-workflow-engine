import { createHash } from 'node:crypto';

const canonical = value =>
  value === null || typeof value !== 'object' ? JSON.stringify(value)
    : Array.isArray(value) ? '[' + value.map(canonical).join(',') + ']'
    : '{' + Object.keys(value).sort().map(key =>
      JSON.stringify(key) + ':' + canonical(value[key])).join(',') + '}';
const hash = value => createHash('sha256').update(canonical(value)).digest('hex');
const copy = value => JSON.parse(JSON.stringify(value));
const allowedSteps = new Set(['context', 'draft', 'review', 'capture']);

export function prepare(definition, record) {
  if (typeof definition?.id !== 'string' || !definition.id || !Array.isArray(definition.steps)
      || definition.steps.length !== 4
      || definition.steps.some((step, index) => !allowedSteps.has(step)
         || step !== ['context','draft','review','capture'][index])) {
    throw Error('Expected ordered context → draft → review → capture workflow');
  }
  if (![record?.id, record?.account, record?.recipient, record?.reason]
      .every(value => typeof value === 'string' && value.trim())) {
    throw Error('A complete synthetic CRM record is required');
  }
  const snapshot = copy({definition, record, message: {
    recipient: record.recipient,
    subject: 'Following up with ' + record.account,
    body: 'Would it be useful to revisit ' + record.reason + '?'
  }});
  return {snapshot, version: hash(snapshot)};
}

export class WorkflowEngine {
  #approvals = new Map();
  #ledger = new Map();
  #outbox = [];
  #validate(prepared) {
    if (!prepared?.snapshot || hash(prepared.snapshot) !== prepared.version)
      throw Error('Preview integrity mismatch; prepare and approve again');
  }
  approve(prepared, actor) {
    this.#validate(prepared);
    if (actor?.kind !== 'human' || !actor.id)
      throw Error('Human review required');
    const receipt = { version: prepared.version, reviewer: actor.id };
    this.#approvals.set(prepared.version, receipt);
    return copy(receipt);
  }
  execute(prepared) {
    this.#validate(prepared);
    if (!this.#approvals.has(prepared.version)) throw Error('No matching approval');
    const key = hash({version: prepared.version, step: 'capture'});
    if (this.#ledger.has(key)) return copy(this.#ledger.get(key));
    const receipt = { idempotencyKey: key, status: 'captured', externalDelivery: false,
      recordId: prepared.snapshot.record.id };
    this.#outbox.push({key, message: copy(prepared.snapshot.message)});
    this.#ledger.set(key, receipt);
    return copy(receipt);
  }
  get outbox() { return copy(this.#outbox); }
}
