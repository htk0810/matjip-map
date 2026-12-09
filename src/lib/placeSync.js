const listFields = new Set(['visits', 'collections']);
const sameValue = (left, right) => JSON.stringify(left) === JSON.stringify(right);

function mergeList(base = [], local = [], remote = []) {
  return [...new Set([...remote, ...local])].filter(value =>
    !base.includes(value) || (local.includes(value) && remote.includes(value)));
}

function mergeRecord(base, local, remote) {
  const merged = { ...remote };
  for (const key of new Set([...Object.keys(base), ...Object.keys(local)])) {
    if (sameValue(base[key], local[key])) continue;
    if (listFields.has(key)) {
      const values = mergeList(base[key], local[key], remote[key]);
      merged[key] = values.length ? (key === 'visits' ? values.sort() : values) : undefined;
    } else if (key === 'memo' && !sameValue(base.memo, remote.memo)
      && local.memo && remote.memo && local.memo !== remote.memo) {
      const suffix = '\n\n' + local.memo;
      merged.memo = remote.memo.endsWith(suffix) ? remote.memo : remote.memo + suffix;
    } else {
      merged[key] = local[key];
    }
  }
  return merged;
}

export function samePlaces(left, right) {
  return left.length === right.length && left.every((place, index) =>
    [...new Set([...Object.keys(place), ...Object.keys(right[index])])]
      .every(key => sameValue(place[key], right[index][key])));
}

// Reflect removals only for records already seen on both devices.
export function reconcilePlaces(base, local, remote) {
  const index = list => new Map(list.map(place => [place.id, place]));
  const baseById = index(base);
  const localById = index(local);
  const remoteById = index(remote);
  const merged = [];
  for (const id of new Set([...remoteById.keys(), ...localById.keys()])) {
    const previous = baseById.get(id);
    const here = localById.get(id);
    const there = remoteById.get(id);
    if (previous && (!here || !there)) continue;
    if (!here || !there) merged.push(here || there);
    else merged.push(mergeRecord(previous || {}, here, there));
  }
  return merged;
}

export async function syncPlaces(remote, owner, base, local) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const current = await remote.read(owner);
    const next = reconcilePlaces(base, local, current?.places || []);
    if (samePlaces(next, current?.places || [])) return next;
    if (await remote.write(owner, current?.revision, next)) return next;
  }
  throw new Error('Concurrent changes prevented synchronization');
}
