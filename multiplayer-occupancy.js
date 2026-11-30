// One seat / station per live Firebase lease. Transactions make simultaneous
// attempts deterministic; expired leases free abandoned resources automatically.
export const leaseDuration = 10000;
export const leaseRefresh = 3000;
const validKey = /^(gym_(bench|treadmill|rope)_[0-9]|vehicle_[a-z0-9]{1,22}_(driver|passenger))$/;

export function leasePath(roomPath, resource) {
  if (!validKey.test(resource)) throw new Error('Invalid multiplayer resource');
  return roomPath + '/shared/occupancy/' + resource;
}

export function ownedBy(lease, uid, token) {
  return lease?.owner === uid && lease?.token === token;
}

export async function claimLease(backend, path, token, now) {
  const uid = backend.uid;
  const until = now + leaseDuration;
  const result = await backend.transaction(path, current => {
    if (current && current.until > now && !ownedBy(current, uid, token)) return;
    return { owner: uid, token, until };
  });
  return result.committed === true && ownedBy(result.snapshot?.val?.(), uid, token);
}

export async function refreshLease(backend, path, token, now) {
  const uid = backend.uid;
  const result = await backend.transaction(path, current => {
    if (!ownedBy(current, uid, token) || current.until <= now) return;
    return { owner: uid, token, until: now + leaseDuration };
  });
  return result.committed === true && ownedBy(result.snapshot?.val?.(), uid, token);
}

export async function releaseLease(backend, path, token) {
  // Never remove a lease already transferred to another player.
  await backend.transaction(path, current => ownedBy(current, backend.uid, token) ? null : undefined);
}
