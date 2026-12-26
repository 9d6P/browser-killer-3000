const api = typeof browser !== 'undefined' ? browser : chrome;
const NAME = 'sleep-timer';
const session = api.storage.session;
const keys = ['deadline', 'remaining'];
let queue = Promise.resolve();
function serial(fn) {
  const result = queue.then(fn);
  queue = result.catch(console.warn);
  return result;
}

const state = s => s.deadline ? 'on' : s.remaining ? 'paused' : 'off';
async function icon(mode) {
  const path = Object.fromEntries([16,32,48,128].map(n => [n, mode+'-'+n+'.png']));
  try { await api.action.setIcon({path}); }
  catch (error) { console.warn('Icon update failed', error); }
}
async function reset() {
  await session.remove(keys);
  await api.alarms.clear(NAME);
  await icon('off');
}
api.runtime.onStartup.addListener(() => serial(reset));
api.runtime.onInstalled.addListener(() => serial(reset));
api.windows.onRemoved.addListener(() => serial(async () => {
  if (state(await session.get(keys)) === 'off') return;
  if (!(await api.windows.getAll(filter)).length) await reset();
}));

async function change({action, minutes}) {
  if (action === "claimIntro") {
    if ((await session.get("introSeen")).introSeen) return false;
    await session.set({introSeen:true});
    return true;
  }
  const old = await session.get(keys);
  const now = Date.now();
  const mode = state(old);
  let next;
  if ((action === 'start' && mode === 'off') || (action === 'setTime' && mode !== 'off')) {
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 360) throw Error('Invalid duration');
    const ms = minutes * 60000;
    next = mode === 'paused' ? {deadline:0,remaining:ms,minutes} : {deadline:now+ms,remaining:0,minutes};
  } else if (action === 'pause' && old.deadline) {
    next = {deadline:0,remaining:Math.max(1,old.deadline-now)};
  } else if (action === 'resume' && old.remaining) {
    next = {deadline:now+old.remaining,remaining:0};
  } else if (action === 'stop') {
    next = {deadline:0,remaining:0};
  } else return old;

  // Replacing a named alarm avoids a gap between clear and create.
  if (next.deadline) await api.alarms.create(NAME,{when:next.deadline});
  try { await session.set(next); }
  catch (error) {
    if (next.deadline) {
      if (old.deadline) await api.alarms.create(NAME,{when:old.deadline});
      else await api.alarms.clear(NAME);
    }
    throw error;
  }
  if (!next.deadline && old.deadline) await api.alarms.clear(NAME);
  if (state(next) !== mode) await icon(state(next));
  return next;
}
api.runtime.onMessage.addListener((msg,sender,reply) => {
  if (!['claimIntro','start','pause','resume','stop','setTime'].includes(msg?.action)) return;
  serial(() => change(msg)).then(data => reply({ok:true,data}), e => reply({ok:false,error:e.message}));
  return true;
});

const filter = {windowTypes:['normal','popup']};
async function closeTabs() {
  const windows = await api.windows.getAll({...filter,populate:true});
  await Promise.allSettled(windows.map(async win => {
    if (!Array.isArray(win.tabs)) return;
    // Never retry a refused close. Leave newly opened tabs alone.
    for (const active of [false,true]) {
      for (const tab of win.tabs) {
        if (!!tab.active !== active || !Number.isInteger(tab.id)) continue;
        try { await api.tabs.remove(tab.id); }
        catch (error) { console.warn('Tab left open',error); }
      }
    }
  }));
}
api.alarms.onAlarm.addListener(alarm => {
  if (alarm.name !== NAME) return;
  serial(async () => {
    const {deadline} = await session.get('deadline');
    if (!deadline) return;
    if (Date.now() < deadline) return api.alarms.create(NAME,{when:deadline});
    await session.set({deadline:0,remaining:0});
    await icon('off');
    await closeTabs();
  });
});
