// One seat or station per active lease. A reconnect can reacquire an expired,
// unclaimed resource without forcing the player out first.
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

export async function claimLease(backend, path, token, clock) {
  const uid = backend.uid;
  const result = await backend.transaction(path, current => {
    const now = typeof clock === 'function' ? clock() : clock;
    if (current?.until > now && !ownedBy(current, uid, token)) return;
    // Firebase may call the updater with uncached null before retrying on the
    // actual server record. A candidate write gives it a chance to retry.
    return { owner: uid, token, until: Math.floor(now + leaseDuration) };
  });
  return result.committed === true && ownedBy(result.snapshot?.val?.(), uid, token);
}

export const refreshLease = claimLease;

export async function releaseLease(backend, path, token) {
  const existing = await backend.read(path);
  if (!ownedBy(existing, backend.uid, token)) return;
  await backend.transaction(path, current => {
    if (current == null) return null;
    if (ownedBy(current, backend.uid, token) && current.until === existing.until) return null;
  });
}
