// Gravity Atelier — input: mouse, touch and keyboard.
// One job: turn pointer and key events into game actions — painting sand and
// water, spawning balls and crates, dragging planks/walls/ropes, grabbing
// bodies, bombing and erasing — and report them to the main loop.
// The toolbar is attached after construction via setUi (the toolbar itself
// needs this input to exist first), so handlers always go through `uiRef`.
import { TOOL_BY_KEY } from './materials.js';
import { WORLD_HEIGHT, WORLD_WIDTH } from './physics.js';

export function createInput(canvas, world, ui) {
  let uiRef = ui;
  const input = {
    tool: 'sand',
    pointer: { x: 0, y: 0, down: false },
    dragStart: null,
    grabbed: null,
    grabConstraint: null,
    mousePoint: null,
    paint: false,
  };

  input.setUi = function setUi(realUi) {
    uiRef = realUi;
  };

  /** The canvas keeps its 16:9 world with object-fit: contain, so it may be
   * letterboxed inside its element box: map through the drawn content box,
   * not the element box, or clicks land in the wrong place (or outside the
   * world entirely) whenever the window is not exactly 16:9. */
  function toWorld(event) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / WORLD_WIDTH, rect.height / WORLD_HEIGHT);
    const drawnW = WORLD_WIDTH * scale;
    const drawnH = WORLD_HEIGHT * scale;
    const offsetX = (rect.width - drawnW) / 2;
    const offsetY = (rect.height - drawnH) / 2;
    return {
      x: (event.clientX - rect.left - offsetX) / scale,
      y: (event.clientY - rect.top - offsetY) / scale,
    };
  }

  function spawnAt(pos) {
    const engine = world.engine;
    if (input.tool === 'ball') world.dropBall(pos.x, pos.y);
    else if (input.tool === 'box') world.dropCrate(pos.x, pos.y);
    else if (input.tool === 'bomb') {
      engine.bomb(pos.x, pos.y, 150);
      uiRef.sound.boom();
    } else if (input.tool === 'eraser') {
      const n = engine.removeAt(pos.x, pos.y, 60);
      if (n > 0) uiRef.sound.pop();
    }
  }

  function finishDrag(pos) {
    const start = input.dragStart;
    if (!start) return;
    const engine = world.engine;
    const dx = pos.x - start.x;
    const dy = pos.y - start.y;
    const len = Math.hypot(dx, dy);
    if (input.tool === 'plank' && len > 24) {
      engine.addPlank(start.x, start.y, pos.x, pos.y, {});
      world.placed += 1;
      uiRef.sound.pop();
    } else if (input.tool === 'wall' && len > 24) {
      engine.addSegment(start.x, start.y, pos.x, pos.y, { color: '#8b98ad' });
      world.placed += 1;
      uiRef.sound.pop();
    } else if (input.tool === 'rope' && len > 30) {
      const target = engine.pointAt(pos.x, pos.y, 40);
      if (target) {
        engine.addRope(start.x, start.y, target.point, { links: 8 });
      } else {
        const ball = engine.addBall(pos.x, pos.y, 18, { color: '#f5a623' });
        engine.addRope(start.x, start.y, ball.pts[0], { links: 8 });
      }
      world.placed += 1;
      uiRef.sound.pop();
    }
    input.dragStart = null;
  }

  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    canvas.setPointerCapture(event.pointerId);
    const pos = toWorld(event);
    input.pointer = { ...pos, down: true };
    uiRef.sound.unlock();
    // Grabbing a body beats spawning: drag it around instead.
    if (input.tool !== 'bomb' && input.tool !== 'eraser' && input.tool !== 'sand' && input.tool !== 'water') {
      const hit = world.engine.pointAt(pos.x, pos.y, 30);
      if (hit) {
        input.grabbed = hit.point;
        input.mousePoint = { x: pos.x, y: pos.y, pinned: true };
        input.grabConstraint = world.engine.addSpring(input.mousePoint, hit.point, 0, 0.6);
        return;
      }
    }
    if (input.tool === 'sand' || input.tool === 'water') {
      input.paint = true;
      world.pour(pos.x, pos.y, input.tool, 8);
    } else if (input.tool === 'plank' || input.tool === 'wall' || input.tool === 'rope') {
      input.dragStart = pos;
    } else {
      spawnAt(pos);
    }
  });

  canvas.addEventListener('pointermove', (event) => {
    const pos = toWorld(event);
    input.pointer = { ...pos, down: input.pointer.down };
    if (input.mousePoint) {
      input.mousePoint.x = pos.x;
      input.mousePoint.y = pos.y;
    }
    if (input.paint) world.pour(pos.x, pos.y, input.tool, 6);
    if (input.dragStart) {
      uiRef.aim = {
        active: true,
        x1: input.dragStart.x,
        y1: input.dragStart.y,
        x2: pos.x,
        y2: pos.y,
        color: input.tool === 'wall' ? '#8b98ad' : input.tool === 'rope' ? '#d8cdb4' : '#c98f4e',
        width: input.tool === 'wall' ? 8 : 10,
      };
    }
  });

  function endPointer(event) {
    const pos = event ? toWorld(event) : input.pointer;
    input.pointer.down = false;
    input.paint = false;
    uiRef.aim = { active: false };
    if (input.grabConstraint) {
      const springs = world.engine.springs;
      const i = springs.indexOf(input.grabConstraint);
      if (i !== -1) springs.splice(i, 1);
      input.grabConstraint = null;
      input.grabbed = null;
      input.mousePoint = null;
    }
    finishDrag(pos);
  }

  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', () => endPointer(null));

  window.addEventListener('keydown', (event) => {
    if (event.target && (event.target.tagName === 'INPUT' || event.target.tagName === 'SELECT')) return;
    const tool = TOOL_BY_KEY[event.key];
    if (tool) {
      uiRef.setTool(tool.id);
      return;
    }
    if (event.code === 'Space') {
      event.preventDefault();
      uiRef.togglePause();
    } else if (event.key === 'r' || event.key === 'R') {
      uiRef.reset();
    } else if (event.key === 'g' || event.key === 'G') {
      uiRef.flipGravity();
    } else if (event.key === 'm' || event.key === 'M') {
      uiRef.toggleSound();
    }
  });

  input.setTool = function setTool(id) {
    input.tool = id;
    input.dragStart = null;
    input.paint = false;
  };

  return input;
}
