import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeScrollChapterState,
  computeSection3DTransform,
  HOLOGRAM_PAGE_TARGETS,
} from './scroll3dMath';

test('centered section settles flat at neutral 3D transform and full opacity', () => {
  const res = computeSection3DTransform(100, 700, 900, false);
  assert.equal(res.rotateXDeg, 0);
  assert.equal(res.translateYpx, 0);
  assert.equal(res.translateZpx, 0);
  assert.equal(res.scale, 1);
  assert.equal(res.opacity, 1);
});

test('off-center section entering from bottom tilts smoothly in 3D perspective', () => {
  const res = computeSection3DTransform(820, 600, 900, false);
  assert.ok(res.rotateXDeg < 0, 'entering bottom section should tilt back cleanly');
  assert.ok(res.translateZpx < 0, 'entering bottom section should recede subtly in Z');
  assert.ok(res.scale < 1 && res.scale > 0.94);
  assert.ok(res.opacity >= 0.72 && res.opacity < 1);
});

test('reduced motion forces flat neutral 3D transforms regardless of scroll position', () => {
  const res = computeSection3DTransform(1500, 600, 900, true);
  assert.equal(res.rotateXDeg, 0);
  assert.equal(res.translateYpx, 0);
  assert.equal(res.translateZpx, 0);
  assert.equal(res.scale, 1);
  assert.equal(res.opacity, 1);
});

test('computeScrollChapterState maps scroll progress to bounded chapter index', () => {
  assert.deepEqual(computeScrollChapterState(0, 4000, 900, 6), {
    progress: 0,
    chapterIndex: 0,
  });
  const mid = computeScrollChapterState(1550, 4000, 900, 6);
  assert.ok(mid.progress > 0.45 && mid.progress < 0.55);
  assert.equal(mid.chapterIndex, 2);

  const end = computeScrollChapterState(5000, 4000, 900, 6);
  assert.equal(end.progress, 1);
  assert.equal(end.chapterIndex, 5);
});

test('hologram page targets cover all 6 core platform destinations', () => {
  const sectionIds = new Set(HOLOGRAM_PAGE_TARGETS.map((t) => t.sectionId));
  assert.ok(sectionIds.has('workspace'));
  assert.ok(sectionIds.has('eight-slots'));
  assert.ok(sectionIds.has('workflow-pipeline'));
  assert.ok(sectionIds.has('security-integrity'));
  assert.ok(sectionIds.has('brief-studio'));
  assert.ok(sectionIds.has('footer-team'));
});
