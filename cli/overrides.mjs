import { mirrorPose } from '../dist/esm/author.js';

function editPose(pose, fields) {
  const result = { ...pose, ...fields };
  for (const [k, v] of Object.entries(fields)) if (v === null) delete result[k];
  return result;
}

// only the local replacement list has references. the player and the checker
// both receive ordinary, independent poses, in exactly this order.
function expandPoses(id, entries) {
  const poses = [];
  if (!Array.isArray(entries)) throw new Error(`Invalid poses override for "${id}"`);
  for (const entry of entries) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      throw new Error(`Invalid override for "${id}" pose ${poses.length}`);
    }
    const { copy, mirror, ...fields } = entry;
    if (fields.via != null && !Array.isArray(fields.via)) {
      const { reverse } = fields.via;
      const path = Number.isInteger(reverse) && poses[reverse]?.via;
      if (Object.keys(fields.via).length !== 1 || !Array.isArray(path) || !path.length) {
        throw new Error(`"${id}" pose ${poses.length}: use via.reverse with an earlier pose that has waypoints`);
      }
      fields.via = structuredClone(path).reverse();
    }
    if (copy === undefined && mirror === undefined) {
      poses.push(fields);
      continue;
    }
    const index = copy !== undefined ? copy : mirror;
    if ((copy !== undefined && mirror !== undefined) ||
        !Number.isInteger(index) || index < 0 || index >= poses.length) {
      throw new Error(`"${id}" pose ${poses.length}: use copy or mirror with an earlier pose number`);
    }
    const source = poses[index];
    const pose = copy !== undefined ? structuredClone(source) : mirrorPose(source);
    poses.push(editPose(pose, fields));
  }
  return poses;
}

export function applyOverrides(move, override = {}) {
  const { poseChanges, poses, ...fields } = override;
  const result = { ...move };
  for (const [k, v] of Object.entries(fields)) {
    if (!k.startsWith('_')) result[k] = v;
  }
  if (poses !== undefined) result.poses = expandPoses(move.id, poses);
  if (poseChanges) {
    for (const key of Object.keys(poseChanges)) {
      if (key !== 'all' && (!/^(0|[1-9]\d*)$/.test(key) || !result.poses?.[key])) {
        throw new Error(`Invalid override index ${key} for "${move.id}"`);
      }
    }
    result.poses = result.poses.map((pose, i) => editPose(pose, { ...poseChanges.all, ...poseChanges[i] }));
  }
  return result;
}
