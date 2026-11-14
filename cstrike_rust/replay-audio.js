// Recorded game effects only. Never fetch arbitrary demo URLs, radio, music or voice.
const ROOT =
  "https://raw.githubusercontent.com/hlds-run/goldsrc-builds/web-assets-v1/stock-assets/v1/";
// Pinned list of identified stock discrete effect filenames; not arbitrary demo paths.
const STOCK_EFFECTS = new Set([
  "sound/buttons/bell1.wav",
  "sound/buttons/blip1.wav",
  "sound/buttons/blip2.wav",
  "sound/buttons/button1.wav",
  "sound/buttons/button10.wav",
  "sound/buttons/button11.wav",
  "sound/buttons/button2.wav",
  "sound/buttons/button3.wav",
  "sound/buttons/button4.wav",
  "sound/buttons/button5.wav",
  "sound/buttons/button6.wav",
  "sound/buttons/button7.wav",
  "sound/buttons/button8.wav",
  "sound/buttons/button9.wav",
  "sound/buttons/latchlocked1.wav",
  "sound/buttons/latchlocked2.wav",
  "sound/buttons/latchunlocked1.wav",
  "sound/buttons/latchunlocked2.wav",
  "sound/buttons/lever1.wav",
  "sound/buttons/lever2.wav",
  "sound/buttons/lever3.wav",
  "sound/buttons/lever4.wav",
  "sound/buttons/lever5.wav",
  "sound/buttons/lightswitch2.wav",
  "sound/buttons/spark1.wav",
  "sound/buttons/spark2.wav",
  "sound/buttons/spark3.wav",
  "sound/buttons/spark4.wav",
  "sound/buttons/spark5.wav",
  "sound/buttons/spark6.wav",
  "sound/debris/beamstart1.wav",
  "sound/debris/beamstart10.wav",
  "sound/debris/beamstart11.wav",
  "sound/debris/beamstart14.wav",
  "sound/debris/beamstart15.wav",
  "sound/debris/beamstart2.wav",
  "sound/debris/beamstart3.wav",
  "sound/debris/beamstart4.wav",
  "sound/debris/beamstart5.wav",
  "sound/debris/beamstart6.wav",
  "sound/debris/beamstart7.wav",
  "sound/debris/beamstart8.wav",
  "sound/debris/beamstart9.wav",
  "sound/debris/bustceiling.wav",
  "sound/debris/bustconcrete1.wav",
  "sound/debris/bustconcrete2.wav",
  "sound/debris/bustcrate1.wav",
  "sound/debris/bustcrate2.wav",
  "sound/debris/bustcrate3.wav",
  "sound/debris/bustflesh1.wav",
  "sound/debris/bustflesh2.wav",
  "sound/debris/bustglass1.wav",
  "sound/debris/bustglass2.wav",
  "sound/debris/bustglass3.wav",
  "sound/debris/bustmetal1.wav",
  "sound/debris/bustmetal2.wav",
  "sound/debris/concrete1.wav",
  "sound/debris/concrete2.wav",
  "sound/debris/concrete3.wav",
  "sound/debris/flesh1.wav",
  "sound/debris/flesh2.wav",
  "sound/debris/flesh3.wav",
  "sound/debris/flesh5.wav",
  "sound/debris/flesh6.wav",
  "sound/debris/flesh7.wav",
  "sound/debris/glass1.wav",
  "sound/debris/glass2.wav",
  "sound/debris/glass3.wav",
  "sound/debris/glass4.wav",
  "sound/debris/metal1.wav",
  "sound/debris/metal2.wav",
  "sound/debris/metal3.wav",
  "sound/debris/metal4.wav",
  "sound/debris/metal5.wav",
  "sound/debris/metal6.wav",
  "sound/debris/pushbox1.wav",
  "sound/debris/pushbox2.wav",
  "sound/debris/pushbox3.wav",
  "sound/debris/wood1.wav",
  "sound/debris/wood2.wav",
  "sound/debris/wood3.wav",
  "sound/debris/wood4.wav",
  "sound/debris/zap1.wav",
  "sound/debris/zap2.wav",
  "sound/debris/zap3.wav",
  "sound/debris/zap4.wav",
  "sound/debris/zap5.wav",
  "sound/debris/zap6.wav",
  "sound/debris/zap7.wav",
  "sound/debris/zap8.wav",
  "sound/doors/aliendoor1.wav",
  "sound/doors/aliendoor2.wav",
  "sound/doors/aliendoor3.wav",
  "sound/doors/aliendoor4.wav",
  "sound/doors/aliendoor5.wav",
  "sound/doors/doormove1.wav",
  "sound/doors/doormove10.wav",
  "sound/doors/doormove2.wav",
  "sound/doors/doormove3.wav",
  "sound/doors/doormove4.wav",
  "sound/doors/doormove5.wav",
  "sound/doors/doormove6.wav",
  "sound/doors/doormove7.wav",
  "sound/doors/doormove8.wav",
  "sound/doors/doormove9.wav",
  "sound/doors/doorstop1.wav",
  "sound/doors/doorstop2.wav",
  "sound/doors/doorstop3.wav",
  "sound/doors/doorstop4.wav",
  "sound/doors/doorstop5.wav",
  "sound/doors/doorstop6.wav",
  "sound/doors/doorstop7.wav",
  "sound/doors/doorstop8.wav",
  "sound/items/9mmclip1.wav",
  "sound/items/9mmclip2.wav",
  "sound/items/airtank1.wav",
  "sound/items/ammopickup1.wav",
  "sound/items/ammopickup2.wav",
  "sound/items/clipinsert1.wav",
  "sound/items/cliprelease1.wav",
  "sound/items/equip_nvg.wav",
  "sound/items/flashlight1.wav",
  "sound/items/guncock1.wav",
  "sound/items/gunpickup1.wav",
  "sound/items/gunpickup2.wav",
  "sound/items/gunpickup3.wav",
  "sound/items/gunpickup4.wav",
  "sound/items/kevlar.wav",
  "sound/items/medcharge4.wav",
  "sound/items/medshot4.wav",
  "sound/items/medshot5.wav",
  "sound/items/medshotno1.wav",
  "sound/items/nvg_off.wav",
  "sound/items/nvg_on.wav",
  "sound/items/smallmedkit1.wav",
  "sound/items/smallmedkit2.wav",
  "sound/items/suitcharge1.wav",
  "sound/items/suitchargeno1.wav",
  "sound/items/suitchargeok1.wav",
  "sound/items/tr_kevlar.wav",
  "sound/items/weapondrop1.wav",
  "sound/plats/bigmove1.wav",
  "sound/plats/bigmove2.wav",
  "sound/plats/bigstop1.wav",
  "sound/plats/bigstop2.wav",
  "sound/plats/elevbell1.wav",
  "sound/plats/elevmove1.wav",
  "sound/plats/elevmove2.wav",
  "sound/plats/elevmove3.wav",
  "sound/plats/freightmove1.wav",
  "sound/plats/freightmove2.wav",
  "sound/plats/freightstop1.wav",
  "sound/plats/heavymove1.wav",
  "sound/plats/heavystop1.wav",
  "sound/plats/heavystop2.wav",
  "sound/plats/platmove1.wav",
  "sound/plats/platstop1.wav",
  "sound/plats/rackmove1.wav",
  "sound/plats/rackstop1.wav",
  "sound/plats/railmove1.wav",
  "sound/plats/railstop1.wav",
  "sound/plats/squeekmove1.wav",
  "sound/plats/squeekstop1.wav",
  "sound/plats/train1.wav",
  "sound/plats/train2.wav",
  "sound/plats/train_use1.wav",
  "sound/plats/ttrain1.wav",
  "sound/plats/ttrain2.wav",
  "sound/plats/ttrain3.wav",
  "sound/plats/ttrain4.wav",
  "sound/plats/ttrain6.wav",
  "sound/plats/ttrain7.wav",
  "sound/plats/ttrain_brake1.wav",
  "sound/plats/ttrain_start1.wav",
  "sound/plats/vehicle1.wav",
  "sound/plats/vehicle2.wav",
  "sound/plats/vehicle3.wav",
  "sound/plats/vehicle4.wav",
  "sound/plats/vehicle6.wav",
  "sound/plats/vehicle7.wav",
  "sound/plats/vehicle_brake1.wav",
  "sound/plats/vehicle_ignition.wav",
  "sound/plats/vehicle_start1.wav",
  "sound/player/bhit_flesh-1.wav",
  "sound/player/bhit_flesh-2.wav",
  "sound/player/bhit_flesh-3.wav",
  "sound/player/bhit_helmet-1.wav",
  "sound/player/bhit_kevlar-1.wav",
  "sound/player/geiger1.wav",
  "sound/player/geiger2.wav",
  "sound/player/geiger3.wav",
  "sound/player/geiger4.wav",
  "sound/player/geiger5.wav",
  "sound/player/geiger6.wav",
  "sound/player/headshot1.wav",
  "sound/player/headshot2.wav",
  "sound/player/headshot3.wav",
  "sound/player/pl_dirt1.wav",
  "sound/player/pl_dirt2.wav",
  "sound/player/pl_dirt3.wav",
  "sound/player/pl_dirt4.wav",
  "sound/player/pl_duct1.wav",
  "sound/player/pl_duct2.wav",
  "sound/player/pl_duct3.wav",
  "sound/player/pl_duct4.wav",
  "sound/player/pl_grate1.wav",
  "sound/player/pl_grate2.wav",
  "sound/player/pl_grate3.wav",
  "sound/player/pl_grate4.wav",
  "sound/player/pl_jump1.wav",
  "sound/player/pl_jump2.wav",
  "sound/player/pl_jumpland2.wav",
  "sound/player/pl_ladder1.wav",
  "sound/player/pl_ladder2.wav",
  "sound/player/pl_ladder3.wav",
  "sound/player/pl_ladder4.wav",
  "sound/player/pl_metal1.wav",
  "sound/player/pl_metal2.wav",
  "sound/player/pl_metal3.wav",
  "sound/player/pl_metal4.wav",
  "sound/player/pl_shell1.wav",
  "sound/player/pl_shell2.wav",
  "sound/player/pl_shell3.wav",
  "sound/player/pl_shot1.wav",
  "sound/player/pl_slosh1.wav",
  "sound/player/pl_slosh2.wav",
  "sound/player/pl_slosh3.wav",
  "sound/player/pl_slosh4.wav",
  "sound/player/pl_snow1.wav",
  "sound/player/pl_snow2.wav",
  "sound/player/pl_snow3.wav",
  "sound/player/pl_snow4.wav",
  "sound/player/pl_snow5.wav",
  "sound/player/pl_snow6.wav",
  "sound/player/pl_step1.wav",
  "sound/player/pl_step2.wav",
  "sound/player/pl_step3.wav",
  "sound/player/pl_step4.wav",
  "sound/player/pl_swim1.wav",
  "sound/player/pl_swim2.wav",
  "sound/player/pl_swim3.wav",
  "sound/player/pl_swim4.wav",
  "sound/player/pl_tile1.wav",
  "sound/player/pl_tile2.wav",
  "sound/player/pl_tile3.wav",
  "sound/player/pl_tile4.wav",
  "sound/player/pl_tile5.wav",
  "sound/player/pl_wade1.wav",
  "sound/player/pl_wade2.wav",
  "sound/player/pl_wade3.wav",
  "sound/player/pl_wade4.wav",
  "sound/player/sprayer.wav",
  "sound/weapons/357_cock1.wav",
  "sound/weapons/357_reload1.wav",
  "sound/weapons/357_shot1.wav",
  "sound/weapons/357_shot2.wav",
  "sound/weapons/ak47-1.wav",
  "sound/weapons/ak47-2.wav",
  "sound/weapons/ak47_boltpull.wav",
  "sound/weapons/ak47_clipin.wav",
  "sound/weapons/ak47_clipout.wav",
  "sound/weapons/aug-1.wav",
  "sound/weapons/aug_boltpull.wav",
  "sound/weapons/aug_boltslap.wav",
  "sound/weapons/aug_clipin.wav",
  "sound/weapons/aug_clipout.wav",
  "sound/weapons/aug_forearm.wav",
  "sound/weapons/awp1.wav",
  "sound/weapons/awp_clipin.wav",
  "sound/weapons/awp_clipout.wav",
  "sound/weapons/awp_deploy.wav",
  "sound/weapons/boltdown.wav",
  "sound/weapons/boltpull1.wav",
  "sound/weapons/boltup.wav",
  "sound/weapons/bullet_hit1.wav",
  "sound/weapons/bullet_hit2.wav",
  "sound/weapons/c4_beep1.wav",
  "sound/weapons/c4_beep2.wav",
  "sound/weapons/c4_beep3.wav",
  "sound/weapons/c4_beep4.wav",
  "sound/weapons/c4_beep5.wav",
  "sound/weapons/c4_click.wav",
  "sound/weapons/c4_disarm.wav",
  "sound/weapons/c4_disarmed.wav",
  "sound/weapons/c4_explode1.wav",
  "sound/weapons/c4_plant.wav",
  "sound/weapons/cbar_hit1.wav",
  "sound/weapons/cbar_hit2.wav",
  "sound/weapons/cbar_hitbod1.wav",
  "sound/weapons/cbar_hitbod2.wav",
  "sound/weapons/cbar_hitbod3.wav",
  "sound/weapons/cbar_miss1.wav",
  "sound/weapons/clipin1.wav",
  "sound/weapons/clipout1.wav",
  "sound/weapons/dbarrel1.wav",
  "sound/weapons/de_clipin.wav",
  "sound/weapons/de_clipout.wav",
  "sound/weapons/de_deploy.wav",
  "sound/weapons/deagle-1.wav",
  "sound/weapons/deagle-2.wav",
  "sound/weapons/debris1.wav",
  "sound/weapons/debris2.wav",
  "sound/weapons/debris3.wav",
  "sound/weapons/dryfire1.wav",
  "sound/weapons/dryfire_pistol.wav",
  "sound/weapons/dryfire_rifle.wav",
  "sound/weapons/egon_off1.wav",
  "sound/weapons/egon_run3.wav",
  "sound/weapons/egon_windup2.wav",
  "sound/weapons/electro4.wav",
  "sound/weapons/electro5.wav",
  "sound/weapons/electro6.wav",
  "sound/weapons/elite_clipout.wav",
  "sound/weapons/elite_deploy.wav",
  "sound/weapons/elite_fire.wav",
  "sound/weapons/elite_leftclipin.wav",
  "sound/weapons/elite_reloadstart.wav",
  "sound/weapons/elite_rightclipin.wav",
  "sound/weapons/elite_sliderelease.wav",
  "sound/weapons/elite_twirl.wav",
  "sound/weapons/explode3.wav",
  "sound/weapons/explode4.wav",
  "sound/weapons/explode5.wav",
  "sound/weapons/famas-1.wav",
  "sound/weapons/famas-2.wav",
  "sound/weapons/famas-burst.wav",
  "sound/weapons/famas_boltpull.wav",
  "sound/weapons/famas_boltslap.wav",
  "sound/weapons/famas_clipin.wav",
  "sound/weapons/famas_clipout.wav",
  "sound/weapons/famas_forearm.wav",
  "sound/weapons/fiveseven-1.wav",
  "sound/weapons/fiveseven_clipin.wav",
  "sound/weapons/fiveseven_clipout.wav",
  "sound/weapons/fiveseven_slidepull.wav",
  "sound/weapons/fiveseven_sliderelease.wav",
  "sound/weapons/flashbang-1.wav",
  "sound/weapons/flashbang-2.wav",
  "sound/weapons/g3sg1-1.wav",
  "sound/weapons/g3sg1_clipin.wav",
  "sound/weapons/g3sg1_clipout.wav",
  "sound/weapons/g3sg1_slide.wav",
  "sound/weapons/g_bounce1.wav",
  "sound/weapons/g_bounce2.wav",
  "sound/weapons/g_bounce3.wav",
  "sound/weapons/g_bounce4.wav",
  "sound/weapons/g_bounce5.wav",
  "sound/weapons/galil-1.wav",
  "sound/weapons/galil-2.wav",
  "sound/weapons/galil_boltpull.wav",
  "sound/weapons/galil_clipin.wav",
  "sound/weapons/galil_clipout.wav",
  "sound/weapons/gauss2.wav",
  "sound/weapons/generic_reload.wav",
  "sound/weapons/generic_shot_reload.wav",
  "sound/weapons/glauncher.wav",
  "sound/weapons/glauncher2.wav",
  "sound/weapons/glock18-1.wav",
  "sound/weapons/glock18-2.wav",
  "sound/weapons/gren_cock1.wav",
  "sound/weapons/grenade_hit1.wav",
  "sound/weapons/grenade_hit2.wav",
  "sound/weapons/grenade_hit3.wav",
  "sound/weapons/he_bounce-1.wav",
  "sound/weapons/headshot2.wav",
  "sound/weapons/hegrenade-1.wav",
  "sound/weapons/hegrenade-2.wav",
  "sound/weapons/hks1.wav",
  "sound/weapons/hks2.wav",
  "sound/weapons/hks3.wav",
  "sound/weapons/knife_deploy1.wav",
  "sound/weapons/knife_hit1.wav",
  "sound/weapons/knife_hit2.wav",
  "sound/weapons/knife_hit3.wav",
  "sound/weapons/knife_hit4.wav",
  "sound/weapons/knife_hitwall1.wav",
  "sound/weapons/knife_slash1.wav",
  "sound/weapons/knife_slash2.wav",
  "sound/weapons/knife_stab.wav",
  "sound/weapons/m249-1.wav",
  "sound/weapons/m249-2.wav",
  "sound/weapons/m249_boxin.wav",
  "sound/weapons/m249_boxout.wav",
  "sound/weapons/m249_chain.wav",
  "sound/weapons/m249_coverdown.wav",
  "sound/weapons/m249_coverup.wav",
  "sound/weapons/m3-1.wav",
  "sound/weapons/m3_insertshell.wav",
  "sound/weapons/m3_pump.wav",
  "sound/weapons/m4a1-1.wav",
  "sound/weapons/m4a1_boltpull.wav",
  "sound/weapons/m4a1_clipin.wav",
  "sound/weapons/m4a1_clipout.wav",
  "sound/weapons/m4a1_deploy.wav",
  "sound/weapons/m4a1_silencer_off.wav",
  "sound/weapons/m4a1_silencer_on.wav",
  "sound/weapons/m4a1_unsil-1.wav",
  "sound/weapons/m4a1_unsil-2.wav",
  "sound/weapons/mac10-1.wav",
  "sound/weapons/mac10_boltpull.wav",
  "sound/weapons/mac10_clipin.wav",
  "sound/weapons/mac10_clipout.wav",
  "sound/weapons/mine_activate.wav",
  "sound/weapons/mine_charge.wav",
  "sound/weapons/mine_deploy.wav",
  "sound/weapons/mortar.wav",
  "sound/weapons/mortarhit.wav",
  "sound/weapons/mp5-1.wav",
  "sound/weapons/mp5-2.wav",
  "sound/weapons/mp5_clipin.wav",
  "sound/weapons/mp5_clipout.wav",
  "sound/weapons/mp5_slideback.wav",
  "sound/weapons/p228-1.wav",
  "sound/weapons/p228_clipin.wav",
  "sound/weapons/p228_clipout.wav",
  "sound/weapons/p228_slidepull.wav",
  "sound/weapons/p228_sliderelease.wav",
  "sound/weapons/p90-1.wav",
  "sound/weapons/p90_boltpull.wav",
  "sound/weapons/p90_clipin.wav",
  "sound/weapons/p90_clipout.wav",
  "sound/weapons/p90_cliprelease.wav",
  "sound/weapons/pinpull.wav",
  "sound/weapons/pl_gun1.wav",
  "sound/weapons/pl_gun2.wav",
  "sound/weapons/pl_gun3.wav",
  "sound/weapons/reload1.wav",
  "sound/weapons/reload2.wav",
  "sound/weapons/reload3.wav",
  "sound/weapons/ric1.wav",
  "sound/weapons/ric2.wav",
  "sound/weapons/ric3.wav",
  "sound/weapons/ric4.wav",
  "sound/weapons/ric5.wav",
  "sound/weapons/ric_conc-1.wav",
  "sound/weapons/ric_conc-2.wav",
  "sound/weapons/ric_metal-1.wav",
  "sound/weapons/ric_metal-2.wav",
  "sound/weapons/rocket1.wav",
  "sound/weapons/rocketfire1.wav",
  "sound/weapons/sbarrel1.wav",
  "sound/weapons/scock1.wav",
  "sound/weapons/scout_bolt.wav",
  "sound/weapons/scout_clipin.wav",
  "sound/weapons/scout_clipout.wav",
  "sound/weapons/scout_fire-1.wav",
  "sound/weapons/sg550-1.wav",
  "sound/weapons/sg550_boltpull.wav",
  "sound/weapons/sg550_clipin.wav",
  "sound/weapons/sg550_clipout.wav",
  "sound/weapons/sg552-1.wav",
  "sound/weapons/sg552-2.wav",
  "sound/weapons/sg552_boltpull.wav",
  "sound/weapons/sg552_clipin.wav",
  "sound/weapons/sg552_clipout.wav",
  "sound/weapons/sg_explode.wav",
  "sound/weapons/slideback1.wav",
  "sound/weapons/sliderelease1.wav",
  "sound/weapons/sshell1.wav",
  "sound/weapons/sshell2.wav",
  "sound/weapons/sshell3.wav",
  "sound/weapons/tmp-1.wav",
  "sound/weapons/tmp-2.wav",
  "sound/weapons/ump45-1.wav",
  "sound/weapons/ump45_boltslap.wav",
  "sound/weapons/ump45_clipin.wav",
  "sound/weapons/ump45_clipout.wav",
  "sound/weapons/usp1.wav",
  "sound/weapons/usp2.wav",
  "sound/weapons/usp_clipin.wav",
  "sound/weapons/usp_clipout.wav",
  "sound/weapons/usp_silencer_off.wav",
  "sound/weapons/usp_silencer_on.wav",
  "sound/weapons/usp_slideback.wav",
  "sound/weapons/usp_sliderelease.wav",
  "sound/weapons/usp_unsil-1.wav",
  "sound/weapons/xbow_fire1.wav",
  "sound/weapons/xbow_fly1.wav",
  "sound/weapons/xbow_hit1.wav",
  "sound/weapons/xbow_hit2.wav",
  "sound/weapons/xbow_hitbod1.wav",
  "sound/weapons/xbow_hitbod2.wav",
  "sound/weapons/xbow_reload1.wav",
  "sound/weapons/xm1014-1.wav",
  "sound/weapons/zoom.wav",
]);
const MAX_BYTES = 2 * 1024 * 1024;
const MAX_VOICES = 64;
const MAX_CACHE_BYTES = 48 * 1024 * 1024;
export function isEffectPath(path) {
  return (
    typeof path === "string" &&
    STOCK_EFFECTS.has(path) &&
    /^sound\/(?:weapons|debris|items|doors|plats|buttons|player)\/[a-z0-9_-]+\.wav$/.test(
      path,
    ) &&
    (!path.startsWith("sound/player/") ||
      /^sound\/player\/(?:pl_(?:dirt|duct|grate|jump|ladder|metal|shell|shot|slosh|snow|step|swim|tile|wade)|bhit_|headshot|sprayer|geiger)/.test(
        path,
      ))
  );
}
// Match the upstream GoldSrc mixer: linear 1000-unit nominal clipping distance,
// source attenuation and left/right separation. Own-camera sounds are centered.
export function stereoGain(event, listener, position = event.origin) {
  const volume = Math.max(0, Math.min(1, event.volume));
  if (!listener) return [0, 0];
  if (listener.slot === event.entity) return [volume, volume];
  const delta = position.map((x, i) => x - listener.origin[i]);
  const distance = Math.hypot(...delta);
  const clip = Math.max(
    0,
    1 - (distance * Math.max(0, event.attenuation)) / 1000,
  );
  const yaw = ((listener.angles?.[1] || 0) * Math.PI) / 180;
  const side = distance
    ? (delta[0] * Math.sin(yaw) - delta[1] * Math.cos(yaw)) / distance
    : 0;
  return [volume * clip * (1 - side), volume * clip * (1 + side)];
}
function lowerBound(events, time) {
  let lo = 0,
    hi = events.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (events[mid].time < time) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}
// GoldSrc WAV files can contain a cue point and a loop in a LIST/adtl or smpl chunk.
// Do not guess looping if the file carries no explicit sample-loop metadata.
function readLoop(bytes) {
  const d = new DataView(bytes);
  if (
    d.byteLength < 12 ||
    d.getUint32(0, false) !== 0x52494646 ||
    d.getUint32(8, false) !== 0x57415645
  )
    return null;
  let rate = 0,
    cue = null,
    loop = null,
    marked = null;
  for (let p = 12; p + 8 <= d.byteLength;) {
    const id = d.getUint32(p, false),
      size = d.getUint32(p + 4, true),
      at = p + 8;
    if (size > d.byteLength - at) break;
    if (id === 0x666d7420 && size >= 16) rate = d.getUint32(at + 4, true); // fmt
    if (id === 0x63756520 && size >= 28 && d.getUint32(at, true) > 0)
      cue = d.getUint32(at + 24, true); // cue
    if (
      id === 0x4c495354 &&
      size >= 24 &&
      d.getUint32(at + 20, false) === 0x6d61726b
    )
      marked = d.getUint32(at + 16, true); // LIST mark
    if (id === 0x736d706c && size >= 60 && d.getUint32(at + 28, true) > 0)
      loop = [d.getUint32(at + 44, true), d.getUint32(at + 48, true) + 1]; // smpl
    p = at + size + (size & 1);
  }
  if (!rate) return null;
  if (loop && loop[1] > loop[0]) return [loop[0] / rate, loop[1] / rate];
  return cue === null
    ? null
    : [
        cue / rate,
        marked !== null && marked > 0 ? (cue + marked) / rate : null,
      ];
}
export class ReplayAudio {
  constructor(report = () => {}) {
    this.report = report;
    this.events = [];
    this.manifest = null;
    this.enabled = true;
    this.context = null;
    this.master = null;
    this.volume = 0.55;
    this.cursor = 0;
    this.cache = new Map();
    this.cacheBytes = 0;
    this.epoch = 0;
    this.active = new Map();
    this.voices = new Set();
    this.channelVersion = new Map();
    this.pending = new Map();
    this.failed = new Set();
    this.started = 0;
    this.available = 0;
    this.listener = null;
  }
  setEvents(events, time = 0) {
    this.stop(time);
    this.events = events
      .filter(
        (e) =>
          Number.isFinite(e.time) &&
          (e.kind === "stop" || isEffectPath(e.path)),
      )
      .sort((a, b) => a.time - b.time);
    this.cursor = lowerBound(this.events, time);
    this.countAvailable();
    this.notify();
  }
  setCatalog(manifest) {
    this.manifest = manifest;
    if (manifest) this.failed.clear();
    this.countAvailable();
    this.notify();
  }
  countAvailable() {
    this.available = this.events.filter(
      (e) => e.kind === "sound" && this.has(e.path),
    ).length;
  }
  has(path) {
    const item = this.manifest?.files?.[path];
    return (
      isEffectPath(path) &&
      Number.isInteger(item?.bytes) &&
      item.bytes > 0 &&
      item.bytes <= MAX_BYTES
    );
  }
  notify() {
    this.report({
      enabled: this.enabled,
      events: this.events.length,
      available: this.available,
      loaded: this.cache.size,
      active: this.voices.size,
      started: this.started,
      failed: this.failed.size,
      running: this.context?.state === "running",
    });
  }
  async unlock() {
    if (!this.enabled) return;
    if (!this.context) {
      const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Context) {
        this.enabled = false;
        this.notify();
        return;
      }
      this.context = new Context();
      this.master = this.context.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(this.context.destination);
    }
    try {
      await this.context.resume();
    } catch {}
    this.notify();
  }
  setEnabled(enabled, time) {
    this.enabled = enabled;
    this.stop(time);
    if (enabled) void this.unlock();
    this.notify();
  }
  setVolume(volume) {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.master) this.master.gain.value = this.volume;
  }
  async get(path) {
    if (this.cache.has(path)) {
      const sample = this.cache.get(path);
      this.cache.delete(path);
      this.cache.set(path, sample);
      return sample;
    }
    if (this.pending.has(path)) return this.pending.get(path);
    if (this.failed.has(path) || !this.context || !this.has(path)) return null;
    const expected = this.manifest.files[path].bytes;
    const promise = (async () => {
      try {
        const r = await fetch(ROOT + path);
        if (!r.ok) throw Error("Unavailable");
        const bytes = await r.arrayBuffer();
        if (bytes.byteLength !== expected) throw Error("Unexpected size");
        const loop = readLoop(bytes);
        const buffer = await this.context.decodeAudioData(bytes);
        if (buffer.duration > 30 || buffer.numberOfChannels > 2)
          throw Error("Unexpected effect format");
        const cost = buffer.length * buffer.numberOfChannels * 4;
        if (cost > MAX_CACHE_BYTES) return null;
        while (this.cacheBytes + cost > MAX_CACHE_BYTES && this.cache.size) {
          const oldest = this.cache.keys().next().value;
          this.cacheBytes -= this.cache.get(oldest).cost;
          this.cache.delete(oldest);
        }
        const sample = { buffer, loop, cost };
        this.cache.set(path, sample);
        this.cacheBytes += cost;
        return sample;
      } catch {
        this.failed.add(path);
        return null;
      } finally {
        this.pending.delete(path);
        this.notify();
      }
    })();
    this.pending.set(path, promise);
    return promise;
  }
  prefetch(time) {
    if (!this.enabled || !this.context || !this.manifest) return;
    const candidates = new Set();
    for (
      let i = lowerBound(this.events, time);
      i < this.events.length &&
      this.events[i].time < time + 8 &&
      candidates.size < 32;
      i++
    ) {
      const path = this.events[i].path;
      if (
        this.has(path) &&
        !this.cache.has(path) &&
        !this.failed.has(path) &&
        !this.pending.has(path)
      )
        candidates.add(path);
    }
    // Bound network concurrency. Called on animation ticks, so the queue refills.
    for (const path of candidates) {
      if (this.pending.size >= 6) break;
      void this.get(path);
    }
  }
  stop(time = 0) {
    this.epoch++;
    this.cursor = lowerBound(this.events, time);
    for (const v of this.voices) {
      try {
        v.source.stop();
      } catch {}
    }
    this.voices.clear();
    this.active.clear();
    this.channelVersion.clear();
    this.notify();
  }
  updateListener(listener, positions) {
    this.listener = listener;
    this.positions = positions;
    if (!this.context) return;
    for (const v of this.voices) {
      const [left, right] = stereoGain(
        v.event,
        listener,
        positions?.get(v.event.entity) || v.event.origin,
      );
      v.left.gain.setTargetAtTime(left, this.context.currentTime, 0.015);
      v.right.gain.setTargetAtTime(right, this.context.currentTime, 0.015);
    }
  }
  channelKey(e, index) {
    return e.channel === 0 ? "auto:" + index : e.entity + ":" + e.channel;
  }
  schedule(until, speed, nowTime) {
    if (
      !this.enabled ||
      !this.context ||
      this.context.state !== "running" ||
      !this.manifest
    )
      return;
    this.prefetch(nowTime);
    const epoch = this.epoch,
      now = this.context.currentTime;
    while (
      this.cursor < this.events.length &&
      this.events[this.cursor].time <= until
    ) {
      const index = this.cursor++,
        e = this.events[index];
      if (e.time < nowTime - 0.25) continue;
      const due = now + (e.time - nowTime) / speed;
      const key = this.channelKey(e, index);
      if (e.kind === "stop") {
        this.channelVersion.set(key, index);
        const v = this.active.get(key);
        if (v) {
          try {
            v.source.stop(Math.max(now, due));
          } catch {}
        }
        continue;
      }
      if (e.flags & 192) {
        const v = this.active.get(key);
        if (v) {
          if (e.flags & 64) v.event.volume = e.volume;
          if (e.flags & 128)
            v.source.playbackRate.setValueAtTime(
              Math.max(0.01, e.pitch / 100) * speed,
              Math.max(now, due),
            );
        }
        continue;
      }
      if (!this.has(e.path)) continue;
      if (e.channel !== 0) this.channelVersion.set(key, index);
      const p = this.cache.get(e.path);
      if (p) this.play(e, key, p, due, speed, epoch, index);
      else if (this.pending.has(e.path) || this.pending.size < 6)
        void this.get(e.path).then((sample) => {
          if (sample) this.play(e, key, sample, due, speed, epoch, index);
        });
    }
  }
  play(e, key, sample, due, speed, epoch, index) {
    if (
      (e.channel !== 0 && this.channelVersion.get(key) !== index) ||
      epoch !== this.epoch ||
      !this.enabled ||
      this.context.state !== "running"
    )
      return;
    const now = this.context.currentTime,
      lag = Math.max(0, now - due);
    if (lag > 0.25) return; // don't play stale effects when a network load takes too long
    const pitch = Math.max(0.01, e.pitch / 100),
      rate = pitch * speed,
      offset = lag * rate;
    if (offset >= sample.buffer.duration) return;
    const old = this.active.get(key);
    if (old) {
      // An asynchronously fetched earlier event must not replace a later one.
      if (old.event.time > e.time) return;
      try {
        old.source.stop(Math.max(now, due));
      } catch {}
    }
    if (this.voices.size >= MAX_VOICES) {
      const first = this.voices.values().next().value;
      try {
        first.source.stop();
      } catch {}
      this.voices.delete(first);
      if (this.active.get(first.key) === first) this.active.delete(first.key);
    }
    const source = this.context.createBufferSource(),
      left = this.context.createGain(),
      right = this.context.createGain(),
      merge = this.context.createChannelMerger(2);
    source.buffer = sample.buffer;
    source.playbackRate.value = rate;
    if (sample.loop) {
      const [start, end] = sample.loop,
        finish = end ?? sample.buffer.duration;
      if (start >= 0 && start < finish && finish <= sample.buffer.duration) {
        source.loop = true;
        source.loopStart = start;
        source.loopEnd = finish;
      }
    }
    const [l, r] = stereoGain(
      e,
      this.listener,
      this.positions?.get(e.entity) || e.origin,
    );
    left.gain.value = l;
    right.gain.value = r;
    source.connect(left);
    source.connect(right);
    left.connect(merge, 0, 0);
    right.connect(merge, 0, 1);
    merge.connect(this.master);
    const v = { source, left, right, key, event: { ...e } };
    this.active.set(key, v);
    this.voices.add(v);
    source.onended = () => {
      try {
        source.disconnect();
        left.disconnect();
        right.disconnect();
        merge.disconnect();
      } catch {}
      this.voices.delete(v);
      if (this.active.get(key) === v) this.active.delete(key);
      this.notify();
    };
    try {
      source.start(Math.max(now, due), offset);
      this.started++;
      this.notify();
    } catch {
      this.voices.delete(v);
      if (this.active.get(key) === v) this.active.delete(key);
    }
  }
}
