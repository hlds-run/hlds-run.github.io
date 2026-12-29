// Recorded effects and fixed stock radio cues. No arbitrary demo URLs, music or player voice.
const ROOT =
  "https://raw.githubusercontent.com/hlds-run/goldsrc-builds/web-assets-v1/stock-assets/v1/";
// Pinned list of identified stock discrete effect filenames; not arbitrary demo paths.
// Exact approved map effect paths; never authorize the general ambience
// namespace (it can contain arbitrary songs, speech and custom files).
const MAP_AMBIENT_EFFECTS = new Set([
  "sound/ambience/dog6.wav","sound/ambience/dog7.wav","sound/ambience/jetflyby1.wav",
  "sound/ambience/wren1.wav","sound/ambience/flies.wav","sound/ambience/tankidle1.wav",
]);
export const isMapAmbientEffect=path=>MAP_AMBIENT_EFFECTS.has(path);
const STOCK_RADIO = new Set([
  "sound/radio/blow.wav",
  "sound/radio/bombdef.wav",
  "sound/radio/bombpl.wav",
  "sound/radio/circleback.wav",
  "sound/radio/clear.wav",
  "sound/radio/com_followcom.wav",
  "sound/radio/com_getinpos.wav",
  "sound/radio/com_go.wav",
  "sound/radio/com_reportin.wav",
  "sound/radio/ct_affirm.wav",
  "sound/radio/ct_backup.wav",
  "sound/radio/ct_coverme.wav",
  "sound/radio/ct_enemys.wav",
  "sound/radio/ct_fireinhole.wav",
  "sound/radio/ct_imhit.wav",
  "sound/radio/ct_inpos.wav",
  "sound/radio/ct_point.wav",
  "sound/radio/ct_reportingin.wav",
  "sound/radio/ctwin.wav",
  "sound/radio/elim.wav",
  "sound/radio/enemydown.wav",
  "sound/radio/fallback.wav",
  "sound/radio/fireassis.wav",
  "sound/radio/flankthem.wav",
  "sound/radio/followme.wav",
  "sound/radio/getout.wav",
  "sound/radio/go.wav",
  "sound/radio/hitassist.wav",
  "sound/radio/hosdown.wav",
  "sound/radio/letsgo.wav",
  "sound/radio/locknload.wav",
  "sound/radio/matedown.wav",
  "sound/radio/meetme.wav",
  "sound/radio/moveout.wav",
  "sound/radio/negative.wav",
  "sound/radio/position.wav",
  "sound/radio/regroup.wav",
  "sound/radio/rescued.wav",
  "sound/radio/roger.wav",
  "sound/radio/rounddraw.wav",
  "sound/radio/sticktog.wav",
  "sound/radio/stormfront.wav",
  "sound/radio/takepoint.wav",
  "sound/radio/terwin.wav",
  "sound/radio/vip.wav",
]);
export const isRadioEffect=path=>STOCK_RADIO.has(path);
// Objective/round voice cues share the radio namespace on disk. Keep them
// separate from ordinary player radio calls, so either can be muted alone.
const ANNOUNCEMENTS=new Set(["blow","bombdef","bombpl","ctwin","elim","hosdown","rescued","rounddraw","terwin","vip"].map(name=>"sound/radio/"+name+".wav"));
export const isAnnouncementEffect=path=>ANNOUNCEMENTS.has(path);
export const voiceCategory=path=>isAnnouncementEffect(path)?"announcements":isRadioEffect(path)?"radio":null;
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
const MAX_DYNAMIC_VOICES = 32;
const MAX_CACHE_BYTES = 48 * 1024 * 1024;
const MAX_RAW_BYTES = 8 * 1024 * 1024;
const MAX_PRELOAD = 6;
// These are short, essential native item cues. Prewarm only samples actually
// called by the recording, and reserve two bounded scheduling slots if the
// ordinary lookahead queue is full. Keep exact native channel semantics.
const MAX_PICKUP_PRIORITY = 2;
export function isPickupEffect(path){
  return isEffectPath(path)&&/^sound\/items\/(?:gunpickup|ammopickup)[1-4]\.wav$/.test(path);
}
export function isEffectPath(path) {
  return (
    typeof path === "string" &&
    (isMapAmbientEffect(path)||isRadioEffect(path)||STOCK_EFFECTS.has(path) &&
    /^sound\/(?:weapons|debris|items|doors|plats|buttons|player)\/[a-z0-9_-]+\.wav$/.test(
      path,
    ) &&
    (!path.startsWith("sound/player/") ||
      /^sound\/player\/(?:pl_(?:dirt|duct|grate|jump|ladder|metal|shell|shot|slosh|snow|step|swim|tile|wade)|bhit_|headshot|sprayer|geiger)/.test(
        path,
      )))
  );
}
// Local one-shot replacements are restricted to the same named stock effects used
// by the replay; map ambience/loops and arbitrary media stay untouched.
const HD_PACK_LIMIT=64*1024*1024, HD_PACK_FILES=512;
const HD_DB="goldsrc-replay-local-hd-effects-v1";
export const isHdEffectPath=path=>isEffectPath(path)&&/^sound\/(?:weapons|debris|items|player|radio)\//.test(path);
const HD_PATHS=[...STOCK_EFFECTS,...STOCK_RADIO].filter(isHdEffectPath);
const HD_BY_BASENAME=new Map();
for(const path of HD_PATHS){const file=path.split("/").at(-1);HD_BY_BASENAME.set(file,HD_BY_BASENAME.has(file)?null:path);}
// Folder import accepts cstrike/sound/<category>/<name>.wav (and pack roots
// containing the category directories). Loose files require a unique basename.
export function hdEffectPath(file){
  const name=String(file?.webkitRelativePath||file?.name||"").toLowerCase();
  if(!name||name.includes("\\")||name.includes(":")||name.startsWith("/")||name.includes("\0"))return null;
  const parts=name.split("/");
  if(parts.some(part=>!part||part==="."||part===".."))return null;
  if(parts.length===1)return HD_BY_BASENAME.get(parts[0])||null;
  const path="sound/"+parts.slice(-2).join("/");
  return isHdEffectPath(path)?path:null;
}
// Strict, bounded mono PCM16 (32–96kHz) WAV. A high-rate replacement label
// describes the imported file, not how it was mastered. Never infer bandwidth.
export function validateHdEffect(bytes){
  if(!(bytes instanceof ArrayBuffer)||bytes.byteLength>MAX_BYTES)return null;
  const info=readWavInfo(bytes);if(!info||info.bits!==16||info.rate<32000||info.rate>96000||info.loop)return null;
  const d=new DataView(bytes);if(d.getUint32(4,true)!==bytes.byteLength-8)return null;
  let fmt=false,data=null,p=12,chunks=0;
  while(p+8<=bytes.byteLength){
    if(++chunks>128)return null;
    const id=d.getUint32(p,false),size=d.getUint32(p+4,true),at=p+8;
    if(size>bytes.byteLength-at)return null;
    if(id===0x666d7420){
      if(fmt||size<16||d.getUint16(at+12,true)!==2||d.getUint32(at+8,true)!==info.rate*2)return null;fmt=true;
    }else if(id===0x64617461){
      if(data!==null||!size||size%2)return null;data=size;
    }
    p=at+size+(size&1);
  }
  if(p!==bytes.byteLength||!fmt||data===null)return null;
  const duration=data/(info.rate*2);
  if(!(duration>0&&duration<=12))return null;
  return {...info,duration};
}
export async function importHdEffectPack(files){
  const pack=new Map();let total=0,skipped=0,duplicates=0,invalid=0,overLimit=0;
  if(files.length>50000)throw Error("Choose a sound pack folder, not an entire drive.");
  for(const file of files){
    const path=hdEffectPath(file);
    if(!path){skipped++;continue;}
    if(pack.has(path)){duplicates++;continue;}
    if(!(file.size>44&&file.size<=MAX_BYTES)){invalid++;continue;}
    if(pack.size>=HD_PACK_FILES||total+file.size>HD_PACK_LIMIT){overLimit++;continue;}
    try{
      const blob=file.slice(0,file.size,"audio/wav"),info=validateHdEffect(await blob.arrayBuffer());
      if(!info){invalid++;continue;}
      pack.set(path,{blob,info});total+=blob.size;
    }catch{invalid++;}
  }
  return {pack,total,skipped,duplicates,invalid,overLimit};
}
function hdDatabase(){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open(HD_DB,1);
    req.onupgradeneeded=()=>req.result.createObjectStore("packs");
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error||Error("Cannot open local pack storage"));
    req.onblocked=()=>reject(Error("Local pack storage blocked"));
  });
}
async function hdTransaction(mode,callback){
  const db=await hdDatabase();
  try{return await new Promise((resolve,reject)=>{
    const tx=db.transaction("packs",mode),req=callback(tx.objectStore("packs"));
    tx.oncomplete=()=>resolve(req.result);
    tx.onabort=tx.onerror=()=>reject(tx.error||Error("Local pack storage failed"));
  });}finally{db.close();}
}
export async function saveHdEffectPack(pack){
  return hdTransaction("readwrite",store=>pack.size?store.put([...pack].map(([path,{blob,info}])=>({path,blob,info})),"current"):store.delete("current"));
}
export async function loadHdEffectPack(){
  const records=await hdTransaction("readonly",store=>store.get("current")),pack=new Map();
  if(!Array.isArray(records)||records.length>HD_PACK_FILES)return pack;
  let total=0;
  for(const entry of records){
    if(!entry||!isHdEffectPath(entry.path)||!(entry.blob instanceof Blob)||entry.blob.size>MAX_BYTES||pack.has(entry.path))continue;
    total+=entry.blob.size;if(total>HD_PACK_LIMIT)break;
    // Revalidate persistent local data before reporting it as available.
    const info=validateHdEffect(await entry.blob.arrayBuffer());if(!info)continue;
    pack.set(entry.path,{blob:entry.blob,info});
  }
  return pack;
}

// Match the upstream GoldSrc mixer: linear 1000-unit nominal clipping distance,
// source attenuation and left/right separation. Own-camera sounds are centered.
export function stereoGain(event, listener, position = event.origin) {
  const volume = Math.max(0, Math.min(1, event.volume || 0));
  if(event.source==="recordedRadio"&&isRadioEffect(event.path))return [volume,volume];
  if (!listener || !Array.isArray(position) || !Array.isArray(listener.origin))
    return [0, 0];
  if (listener.slot === event.entity) return [volume, volume];
  if(event.source==="recordedReload"||event.source==="reconstructedPlantAnimation")return [0,0]; // explicitly local client cue
  const delta = position.map((x, i) => x - listener.origin[i]);
  const distance = Math.hypot(...delta);
  const clip = Math.max(
    0,
    1 - (distance * Math.max(0, event.attenuation)) / 1000,
  );
  const [pitch = 0, yaw = 0, roll = 0] = (listener.angles || [0, 0, 0]).map(
    (v) => ((v || 0) * Math.PI) / 180,
  );
  // GoldSrc AngleVectors(right): recorded view roll matters when available.
  const sp = Math.sin(pitch),
    cp = Math.cos(pitch),
    sy = Math.sin(yaw),
    cy = Math.cos(yaw),
    sr = Math.sin(roll),
    cr = Math.cos(roll);
  const right = [-sr * sp * cy + cr * sy, -sr * sp * sy - cr * cy, -sr * cp];
  const side = distance
    ? delta.reduce((sum, value, i) => sum + value * right[i], 0) / distance
    : 0;
  return [volume * clip * (1 - side), volume * clip * (1 + side)];
}
// The upstream 8-bit mixer uses a lookup table: channel volume is clamped
// to 255 and quantized to steps of eight before mixing. The 16-bit path
// keeps the full spatialized volume. Preserve that distinction after the
// browser decodes the original PCM into float samples.
export function pcmGain(gain, bits) {
  const value = Math.floor(Math.max(0, gain) * 255 + 1e-8);
  return bits === 8 ? (Math.min(255, value) & ~7) / 256 : value / 256;
}
// A clean floating-point mix keeps the exact stock waveform and removes
// the additional vintage 8-bit channel-volume staircase. Classic mode retains
// the original quantized/clamped mixer response for direct comparison.
export function effectGain(gain,bits,profile="enhanced"){
  if(profile==="classic")return pcmGain(gain,bits);
  const v=Number.isFinite(gain)?Math.max(0,gain):0;
  return bits===8?Math.min(1,v):Math.min(2,v);
}
export function qualityFilter(context,input,profile){
  if(typeof context.createBiquadFilter!=="function")return {output:input,filter:null};
  const filter=context.createBiquadFilter();
  filter.type="highshelf";filter.frequency.value=2600;filter.gain.value=profile==="enhanced"?2:0;
  input.connect(filter);
  return {output:filter,filter};
}
// Footsteps and ladder contact in the stock archive are mostly 11025 Hz,
// 8-bit and unusually dark. Their useful midrange is below the mix-wide
// 2600 Hz shelf. Use a gentle, linear, movement-only tonal balance; leave
// shots, explosions and the original source samples unchanged.
export function isMovementEffect(path){
  return isEffectPath(path)&&/^sound\/player\/pl_(?:step|ladder|dirt|duct|grate|metal|tile|slosh|wade|snow|swim|jump|jumpland)\d*\.wav$/.test(path);
}
export function movementMix(context,destination,profile){
  if(typeof context.createBiquadFilter!=="function")return null;
  const input=context.createGain(),low=context.createBiquadFilter(),presence=context.createBiquadFilter();
  low.type="lowshelf";low.frequency.value=320;
  presence.type="peaking";presence.frequency.value=1500;presence.Q.value=.75;
  input.connect(low);low.connect(presence);presence.connect(destination);
  // Concrete/metal/ladder assets have most energy below 350 Hz. Reduce
  // masking while bringing out recorded contact noise in the existing band.
  const parameters=()=>profile==="enhanced"?[Math.pow(10,1/20),-3,5]:[1,0,0];
  const set=(next,smooth=false)=>{
    profile=next;const values=parameters(),params=[input.gain,low.gain,presence.gain];
    for(let i=0;i<params.length;i++){
      if(smooth&&typeof params[i].setTargetAtTime==="function")params[i].setTargetAtTime(values[i],context.currentTime,.025);
      else params[i].value=values[i];
    }
  };
  set(profile);
  return {input,low,presence,set};
}
export const isKnifeSwingEffect=path=>path==="sound/weapons/knife_slash1.wav"||path==="sound/weapons/knife_slash2.wav";
export const isSprayEffect=path=>path==="sound/player/sprayer.wav";
const C4_KEYPAD="sound/weapons/c4_click.wav";
export const isKeypadEffect=path=>path===C4_KEYPAD;
// Approved stock v_c4.mdl, SHA-256 149f4303dcfe7451beefe7517fe7d737b9d8ac9c7a4d04a4ac92fd992426428e:
// pressbutton sequence #3, 33 FPS; seven studio sound events (5004).
// These are client-side animation cues, not server sound packets.
const C4_KEYPAD_FRAMES=Object.freeze([39,47,54,62,70,78,84]);
const C4_KEYPAD_FPS=33;
export function withPlantKeypadSounds(recorded,index){
  const clicks=recorded.filter(e=>e.kind==="sound"&&isKeypadEffect(e.path)&&!isChange(e)&&e.pitch>0&&Number.isFinite(e.time));
  const recovered=[];
  for(const a of index?.actions||[]){
    if(a.kind!=="plant"||!a.confirmed||a.source!=="recorded C4 animation (estimated start)"||!Number.isInteger(a.slot)||a.slot<1||a.slot>32)continue;
    const duration=a.end-a.start;
    // Do not assume the stock animation timing for partial/custom-speed
    // attempts. Existing native receipts always take precedence.
    if(!Number.isFinite(duration)||duration<2.7||duration>3.4||clicks.some(e=>e.time>=a.start-.25&&e.time<=a.end+.25))continue;
    const planted=index.phases.find(p=>p.time===a.end);
    if(!planted||!Array.isArray(planted.origin)||planted.origin.length!==3||!planted.origin.every(Number.isFinite))continue;
    for(const frame of C4_KEYPAD_FRAMES){
      const time=a.start+frame/C4_KEYPAD_FPS;
      if(time>=a.end)break;
      recovered.push({kind:"sound",time,path:C4_KEYPAD,source:"reconstructedPlantAnimation",estimated:true,entity:a.slot,channel:0,volume:1,attenuation:1,pitch:100,flags:0,static:false,origin:planted.origin.slice()});
    }
  }
  return recovered.length?[...recorded,...recovered]:recorded;
}
export const isDetailEffect=path=>isMovementEffect(path)||isKnifeSwingEffect(path)||isSprayEffect(path)||isKeypadEffect(path);
// Stock knife whooshes are almost entirely below 350 Hz; bring out only
// their recorded midrange. Conversely, spray already has strong high-band
// noise, so compensate the master presence shelf instead of amplifying it.
export function detailMix(context,destination,profile){
  if(typeof context.createBiquadFilter!=="function")return null;
  const knife=context.createBiquadFilter(),knifePresence=context.createBiquadFilter(),spray=context.createBiquadFilter();
  knife.type="lowshelf";knife.frequency.value=150;
  knifePresence.type="peaking";knifePresence.frequency.value=600;knifePresence.Q.value=.8;
  spray.type="highshelf";spray.frequency.value=2600;
  knife.connect(knifePresence);knifePresence.connect(destination);spray.connect(destination);
  const set=(next,smooth=false)=>{
    const values=next==="enhanced"?[-1.5,4,-2]:[0,0,0];
    for(const [i,param] of [knife.gain,knifePresence.gain,spray.gain].entries()){
      if(smooth&&typeof param.setTargetAtTime==="function")param.setTargetAtTime(values[i],context.currentTime,.025);
      else param.value=values[i];
    }
  };
  set(profile);
  return {knife,knifePresence,spray,set};
}
// GoldSrc dephases two copies of a dynamic sample that start together
// (S_StartDynamicSound). Client RNG is absent from DEMs. A stable 0–100 ms
// source offset for an additional *audible remote* movement cue prevents
// coherent stacking; retain the exact event onset, pitch and own-camera attack.
export function movementPhaseOffset(event,duration){
  if(!Number.isFinite(duration)||duration<=.02)return 0;
  const key=[event.path,event.time,event.entity,event.channel].join(":");
  let hash=2166136261;
  for(let i=0;i<key.length;i++)hash=Math.imul(hash^key.charCodeAt(i),16777619)>>>0;
  return Math.min((hash%1103)/11025,Math.max(0,duration-.02));
}
// A transparent soft peak guard: identity through ±0.9 and a smooth
// bounded knee above it. Unlike DynamicsCompressor, this adds no automatic
// makeup gain or look-ahead delay. The headroom scaling is internal to the
// shaper, not a reduction in normal listening volume.
export function connectPeakGuard(context, input, destination) {
  if (typeof context.createWaveShaper !== "function") {
    input.connect(destination);
    return false;
  }
  const headroom = 128,
    knee = 0.9,
    ceiling = 0.995;
  const scale = context.createGain();
  scale.gain.value = 1 / headroom;
  const shaper = context.createWaveShaper();
  const curve = new Float32Array(65537);
  for (let i = 0; i < curve.length; i++) {
    const x = ((i / (curve.length - 1)) * 2 - 1) * headroom,
      a = Math.abs(x);
    curve[i] =
      Math.sign(x) *
      (a <= knee
        ? a
        : knee +
          (ceiling - knee) * (1 - Math.exp(-(a - knee) / (ceiling - knee))));
  }
  shaper.curve = curve;
  shaper.oversample = "none";
  const output = context.createGain();
  input.connect(scale);
  scale.connect(shaper);
  shaper.connect(output);
  output.connect(destination);
  return true;
}
const isChange = (e) => (e.flags & 192) !== 0;
const channelId = (e) => e.source==="recordedRadio" ? "radio:"+e.sender : e.entity + ":" + e.channel;
const dynamic = (e) => e.kind === "sound" && !e.static && e.channel !== 0;
// Repeated named map static sounds are reassertions of distinct recorded
// entity channels. Replace the previous voice instead of layering loops.
// World/zero entity static sounds lack an unambiguous owner: do not infer one.
const mapStatic = e=>e.kind==="sound"&&e.static&&e.entity>0&&isMapAmbientEffect(e.path);
const replacing = e=>dynamic(e)||mapStatic(e);
const soundPosition=(e,positions)=>e.static?e.origin:(positions?.get(e.entity)||e.origin);
// Reconstruct previous *recorded* static starts for seek/unpause. No map
// entity trigger simulation, no synthetic sounds, and no general loop guess.
export function ambientAt(events,time){
  const states=new Map();
  for(const e of events){
    if(e.time>=time)break;
    const key=channelId(e),previous=states.get(key);
    if(e.kind==="stop"){states.delete(key);continue;}
    if(isChange(e)&&previous&&previous.event.path===e.path){
      previous.offset+=(e.time-previous.at)*previous.event.pitch/100;
      previous.at=e.time;
      if(e.flags&64)previous.event.volume=e.volume;
      if(e.flags&128&&e.pitch>0)previous.event.pitch=e.pitch;
      continue;
    }
    if(mapStatic(e)&&e.pitch>0)states.set(key,{event:{...e},offset:0,at:e.time});
    else if(replacing(e))states.delete(key);
  }
  return [...states.values()].filter(s=>s.event.endAt===null||s.event.endAt>time)
    .map(s=>({event:s.event,offset:s.offset+(time-s.at)*s.event.pitch/100,time}));
}
// A non-auto native channel has only one sound at a timestamp. Collapse
// simultaneous replacements before scheduling; keep raw event counts for
// diagnostics. A directly recorded sound is stronger evidence than a
// reconstructed client-event sound when they conflict at the exact tick.
// Stops and volume/pitch changes are ordered barriers, not duplicates.
export function prepareEffects(raw) {
  const sorted = raw
    .filter(
      (e) =>
        Number.isFinite(e.time) && (e.kind === "stop" || isEffectPath(e.path)),
    )
    .sort((a, b) => a.time - b.time);
  const queue = [];
  let tick = null;
  const starts = new Map();
  let coalesced = 0,
    invalidPitch = 0;
  for (const e of sorted) {
    if (e.time !== tick) {
      starts.clear();
      tick = e.time;
    }
    const key = channelId(e);
    if (e.kind === "stop" || isChange(e)) {
      starts.delete(key);
    } else if (e.pitch === 0) {
      ++invalidPitch; // S_StartSound ignores an ordinary start with pitch 0.
      continue;
    } else if (replacing(e)) {
      if (starts.has(key)) {
        const previous = starts.get(key);
        if (
          queue[previous].source !== "clientEvent" &&
          e.source === "clientEvent"
        ) {
          ++coalesced;
          continue;
        }
        queue[previous] = null;
        ++coalesced;
      }
      starts.set(key, queue.length);
    }
    queue.push(e);
  }
  const events = queue.filter(Boolean);
  // Compute the next native replacement or explicit stop in replay time.
  // An asynchronously decoded earlier cue may still play its remaining
  // window, but cannot overwrite a future voice already scheduled.
  const nextStart = new Map(),
    nextStop = new Map();
  for (let i = events.length - 1; i >= 0; --i) {
    const e = events[i],
      key = channelId(e);
    if (e.kind === "stop") {
      nextStop.set(key, e.time);
      continue;
    }
    const cutoff = Math.min(
      nextStop.get(key) ?? Infinity,
      replacing(e) ? (nextStart.get(key) ?? Infinity) : Infinity,
    );
    events[i] = { ...e, endAt: Number.isFinite(cutoff) ? cutoff : null };
    if (replacing(e) && !isChange(e)) nextStart.set(key, e.time);
  }
  return { raw: sorted, events, coalesced, invalidPitch };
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
export function readWavInfo(bytes) {
  const d = new DataView(bytes);
  if (
    d.byteLength < 12 ||
    d.getUint32(0, false) !== 0x52494646 ||
    d.getUint32(8, false) !== 0x57415645
  )
    return null;
  let rate = 0,
    format = 0,
    channels = 0,
    bits = 0,
    cue = null,
    loop = null,
    marked = null;
  for (let p = 12; p + 8 <= d.byteLength;) {
    const id = d.getUint32(p, false),
      size = d.getUint32(p + 4, true),
      at = p + 8;
    if (size > d.byteLength - at) break;
    if (id === 0x666d7420 && size >= 16) {
      format = d.getUint16(at, true);
      channels = d.getUint16(at + 2, true);
      rate = d.getUint32(at + 4, true);
      bits = d.getUint16(at + 14, true);
    }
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
  if (
    format !== 1 ||
    channels !== 1 ||
    ![8, 16].includes(bits) ||
    !Number.isInteger(rate) ||
    rate < 1000 ||
    rate > 192000
  )
    return null;
  const seconds =
    loop && loop[1] > loop[0]
      ? [loop[0] / rate, loop[1] / rate]
      : cue === null
        ? null
        : [
            cue / rate,
            marked !== null && marked > 0 ? (cue + marked) / rate : null,
          ];
  return { rate, bits, channels, loop: seconds };
}
// Original mono PCM only. No generated harmonics, pitch shifts, sample
// replacements, or source bandwidth claims. Treat nonstandard files as errors.
export function stockPcm(bytes){
  const info=readWavInfo(bytes);if(!info)return null;
  const d=new DataView(bytes),stride=info.bits/8;
  for(let p=12;p+8<=d.byteLength;){
    const id=d.getUint32(p,false),size=d.getUint32(p+4,true),at=p+8;
    if(size>d.byteLength-at)return null;
    if(id===0x64617461){
      if(!size||size%stride||size/stride>info.rate*30)return null;
      const samples=new Float32Array(size/stride);
      for(let i=0;i<samples.length;i++)samples[i]=info.bits===8?(d.getUint8(at+i)-128)/128:d.getInt16(at+i*2,true)/32768;
      return {info,samples};
    }
    p=at+size+(size&1);
  }
  return null;
}
const kernels=new Map();
const PHASES=512,RADIUS=24,TAPS=RADIUS*2;
function kernelFor(from,to){
  const key=from+":"+to;let bank=kernels.get(key);if(bank)return bank;
  // Windowed-sinc anti-imaging/anti-aliasing; normalize each fractional phase
  // so a constant signal remains constant and no extra gain is introduced.
  const cutoff=Math.min(1,to/from)*.96;
  bank=new Float32Array((PHASES+1)*TAPS);
  for(let phase=0;phase<=PHASES;phase++){
    const frac=phase/PHASES;let sum=0;
    for(let i=0;i<TAPS;i++){
      const x=i-RADIUS+1-frac,z=Math.PI*x*cutoff;
      const window=Math.abs(x)>=RADIUS?0:.42+.5*Math.cos(Math.PI*x/RADIUS)+.08*Math.cos(2*Math.PI*x/RADIUS);
      const weight=(Math.abs(z)<1e-10?cutoff:Math.sin(z)/(Math.PI*x))*window;
      bank[phase*TAPS+i]=weight;sum+=weight;
    }
    for(let i=0;i<TAPS;i++)bank[phase*TAPS+i]/=sum;
  }
  if(kernels.size>=12)kernels.delete(kernels.keys().next().value);
  kernels.set(key,bank);return bank;
}
export function resamplePcm(samples,from,to){
  if(!(samples instanceof Float32Array)||!samples.length||!Number.isInteger(from)||!Number.isInteger(to)||from<1000||to<1000||from>192000||to>192000)throw Error("Invalid effect sample rate");
  if(from===to)return samples;
  const length=Math.max(1,Math.round(samples.length*to/from));
  if(length>to*30+1)throw Error("Effect duration exceeds budget");
  const out=new Float32Array(length),bank=kernelFor(from,to);
  for(let n=0;n<length;n++){
    const at=n*from/to,base=Math.floor(at),phase=Math.round((at-base)*PHASES),offset=phase*TAPS;
    let v=0;
    for(let i=0;i<TAPS;i++){const j=base+i-RADIUS+1;if(j>=0&&j<samples.length)v+=samples[j]*bank[offset+i];}
    out[n]=v;
  }
  return out;
}
// The same immutable module runs in a dedicated audio conversion worker.
// A platform-native decode remains the fallback if workers are unavailable.
if(typeof DedicatedWorkerGlobalScope!=="undefined"&&globalThis instanceof DedicatedWorkerGlobalScope){
  self.onmessage=({data:m})=>{
    if(m.kind!=="stockPcm")return;
    try{
      const pcm=stockPcm(m.bytes);if(!pcm)throw Error("Unsupported stock PCM");
      const samples=resamplePcm(pcm.samples,pcm.info.rate,m.rate);
      self.postMessage({id:m.id,samples},[samples.buffer]);
    }catch(e){self.postMessage({id:m.id,error:String(e?.message||e)});}
  };
}
export class ReplayAudio {
  constructor(report = () => {}) {
    this.report = report;
    this.events = [];
    this.reconstructedKeypad=0;
    this.ambientEvents=[];
    this.radioEvents=[];
    this.resumeAmbientTime=null;
    this.recordedEvents = [];
    this.coalesced = 0;
    this.invalidPitch = 0;
    this.formats = new Map();
    this.effectPaths = new Set();
    this.outputLimiter = false;
    this.profile="enhanced";
    this.clarity=null;
    this.movement=null;this.detail=null;
    this.resampler=null;this.resamplePending=new Map();this.resampleId=0;this.resamplerUnavailable=false;
    this.rawCache=new Map();this.rawPending=new Map();this.rawBytes=0;
    this.counters = this.newCounters();
    this.time = 0;
    this.manifest = null;
    this.hdPack=new Map();this.hdMode=false;this.hdFailed=new Set();
    this.assetGeneration=0;this.assetAbort=new AbortController();
    this.enabled = true;
    this.voiceEnabled={radio:true,announcements:true};
    this.voiceGeneration={radio:0,announcements:0};
    this.context = null;
    this.master = null;
    this.volume = 0.55;
    this.cursor = 0;
    this.cache = new Map();
    this.cacheBytes = 0;
    this.epoch = 0;
    this.active = new Map();
    this.voices = new Set();

    this.pending = new Map();
    this.failed = new Set();
    this.started = 0;
    this.available = 0;
    this.effectiveAvailable = 0;
    this.listener = null;
  }
  setEvents(events, time = 0) {
    this.stop(time, false);
    const prepared = prepareEffects(events);
    this.recordedEvents = prepared.raw;
    this.events = prepared.events;
    this.reconstructedKeypad=this.events.filter(e=>e.source==="reconstructedPlantAnimation").length;
    const ambientKeys=new Set(this.events.filter(mapStatic).map(channelId));
    this.ambientEvents=this.events.filter(e=>ambientKeys.has(channelId(e)));
    this.radioEvents=this.events.filter(e=>isRadioEffect(e.path)&&!isChange(e));
    this.coalesced = prepared.coalesced;
    this.invalidPitch = prepared.invalidPitch;
    this.effectPaths = new Set(
      this.events.filter((e) => e.kind === "sound").map((e) => e.path),
    );
    // Recording-wide common pickups are cheap to keep hot. Other item
    // sounds follow the usual seek-window prefetch; all are still allowlisted.
    const counts=new Map();
    for(const e of this.events)if(isPickupEffect(e.path)&&!isChange(e))
      counts.set(e.path,(counts.get(e.path)||0)+1);
    this.pickupPaths=[...counts].sort((a,b)=>b[1]-a[1]).slice(0,MAX_PICKUP_PRIORITY).map(([path])=>path);
    // Warm the four most frequently recorded movement variants and the
    // recorded spray/knife-swing samples. They are short, and a late decode
    // can otherwise consume most of the transient. Keep the existing six
    // network slots and shared two urgent decode slots.
    const steps=new Map(),details=new Set();
    for(const e of this.events)if(e.kind==="sound"&&!isChange(e)){
      if(isMovementEffect(e.path))steps.set(e.path,(steps.get(e.path)||0)+1);
      else if(isKnifeSwingEffect(e.path)||isSprayEffect(e.path)||isKeypadEffect(e.path))details.add(e.path);
    }
    this.detailPaths=[...steps].sort((a,b)=>b[1]-a[1]).slice(0,4).map(([path])=>path).concat([...details]);
    this.counters = this.newCounters();
    this.started = 0;
    this.cursor = lowerBound(this.events, time);
    this.countAvailable();
    this.notify();
  }
  setCatalog(manifest) {
    this.manifest = manifest;
    if (manifest) this.failed.clear();
    this.countAvailable();
    this.prefetch(this.time);
    this.notify();
  }
  setHdPack(pack,enabled=false,time=this.time){
    const nextPack=pack instanceof Map?pack:new Map(),nextMode=!!enabled&&nextPack.size>0;
    const changed=this.hdMode!==nextMode||(nextMode&&nextPack!==this.hdPack);
    this.hdPack=nextPack;this.hdMode=nextMode;
    if(changed){
      // Cancel stale decode/fetch results as well as already scheduled voices.
      // Seek alone does not invalidate sample bytes; source changes do.
      this.assetGeneration++;this.assetAbort.abort();this.assetAbort=new AbortController();
      this.cache.clear();this.cacheBytes=0;this.pending.clear();this.rawCache.clear();this.rawBytes=0;
      this.rawPending.clear();this.failed.clear();this.hdFailed.clear();this.formats.clear();
      this.stop(time,false);
    }
    this.countAvailable();
    if(changed)this.prefetch(time);
    this.notify();
  }
  countAvailable() {
    this.hdMatching=[...this.effectPaths].filter(path=>this.hdPack.has(path)).length;
    this.available = this.recordedEvents.filter(
      (e) => e.kind === "sound" && this.has(e.path),
    ).length;
    this.effectiveAvailable = this.events.filter(
      (e) => e.kind === "sound" && this.has(e.path) && this.effectEnabled(e.path),
    ).length;
  }
  newCounters() {
    return { late: 0, replaced: 0, inaudible: 0, unavailable: 0, budget: 0 };
  }
  sourceFormats() {
    const formats = new Map();
    for (const [path, format] of this.formats) {
      if (!this.effectPaths.has(path)) continue;
      const key = (format.source||"stock")+":"+format.rate + ":" + format.bits + ":" + format.channels;
      if (!formats.has(key))
        formats.set(key, {
          rate: format.rate,
          bits: format.bits,
          channels: format.channels,
          source:format.source||"stock",
          count: 0,
        });
      formats.get(key).count++;
    }
    return [...formats.values()].sort(
      (a, b) => a.rate - b.rate || a.bits - b.bits,
    );
  }
  has(path) {
    return this.hdMode&&this.hdPack.has(path)&&!this.hdFailed.has(path)||this.hasStock(path);
  }
  hasStock(path){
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
      radioEnabled: this.voiceEnabled.radio,
      announcementsEnabled: this.voiceEnabled.announcements,
      events: this.recordedEvents.length,
      available: this.available,
      effectiveEvents: this.events.length,
      effectiveAvailable: this.effectiveAvailable,
      reconstructedKeypad: this.reconstructedKeypad,
      hdPackFiles:this.hdPack.size,hdMode:this.hdMode,hdMatching:this.hdMatching||0,hdFailed:this.hdFailed.size,

      coalesced: this.coalesced,
      invalidPitch: this.invalidPitch,
      sourceFormats: this.sourceFormats(),
      outputSampleRate: this.context?.sampleRate || null,
      decodedSampleRates: [
        ...new Set([...this.cache.values()].map((s) => s.buffer.sampleRate)),
      ],
      outputLimiter: this.outputLimiter,
      profile:this.profile,preloaded:this.rawCache.size,
      highQualityResampling:!!this.resampler&&!this.resamplerUnavailable,
      skipped: { ...this.counters },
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
      try{this.context=new Context({latencyHint:"interactive"});}catch{this.context=new Context();}
      this.master = this.context.createGain();
      this.master.gain.value = this.volume;
      // Use the device's actual sample rate, not a forced low-rate mixer.
      // Gentle presence EQ is optional and applied before peak protection.
      const quality=qualityFilter(this.context,this.master,this.profile);this.clarity=quality.filter;
      this.movement=movementMix(this.context,this.master,this.profile);
      this.detail=detailMix(this.context,this.master,this.profile);
      this.outputLimiter=connectPeakGuard(this.context,quality.output,this.context.destination);
    }
    try {
      await this.context.resume();
    } catch {}
    this.prefetch(this.time);
    this.notify();
  }
  setEnabled(enabled, time) {
    this.enabled = enabled;
    this.stop(time);
    if (enabled) void this.unlock();
    this.notify();
  }
  effectEnabled(path) {
    const category=voiceCategory(path);
    return !category||this.voiceEnabled[category];
  }
  effectGeneration(path) {
    const category=voiceCategory(path);
    return category?this.voiceGeneration[category]:0;
  }
  setRadioEnabled(enabled) {this.setVoiceCategory("radio",enabled);}
  setAnnouncementsEnabled(enabled) {this.setVoiceCategory("announcements",enabled);}
  setVoiceCategory(category,enabled) {
    enabled=!!enabled;
    if(this.voiceEnabled[category]===enabled)return;
    this.voiceEnabled[category]=enabled;
    // Invalidate every asynchronous start for this category, even if the
    // user toggles it back on before that pending decode finishes.
    this.voiceGeneration[category]++;
    if(!enabled)for(const v of [...this.voices]){
      if(voiceCategory(v.event.path)!==category)continue;
      this.stopVoice(v,this.context.currentTime);
      this.voices.delete(v);
      if(this.active.get(v.key)===v)this.active.delete(v.key);
    }
    this.countAvailable();
    // Keep the shared event cursor and other active sounds untouched. New
    // relevant cues play normally from the current playback/seek position.
    if(enabled)this.prefetch(this.time);
    this.notify();
  }
  setVolume(volume) {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.master) this.master.gain.value = this.volume;
  }
  setQuality(profile){
    this.profile=profile==="classic"?"classic":"enhanced";
    if(this.clarity)this.clarity.gain.setTargetAtTime(this.profile==="enhanced"?2:0,this.context.currentTime,.025);
    this.movement?.set(this.profile,true);
    this.detail?.set(this.profile,true);
    if(this.listener)this.updateListener(this.listener,this.positions);
    this.notify();
  }
  async getRaw(path,generation=this.assetGeneration){
    if(generation!==this.assetGeneration)return null;
    if(this.rawCache.has(path)){const item=this.rawCache.get(path);this.rawCache.delete(path);this.rawCache.set(path,item);return item;}
    if(this.rawPending.has(path))return this.rawPending.get(path);
    if(this.failed.has(path)||!this.has(path))return null;
    // A previous seek's prefetch may occupy the entire raw queue. Waiting for
    // a slot keeps the same concurrency limit without treating a temporary
    // backlog as a missing WAV (especially audible on very short steps).
    if(this.rawPending.size>=MAX_PRELOAD){
      await Promise.race(this.rawPending.values());
      return this.getRaw(path,generation);
    }
    const expected=this.manifest?.files?.[path]?.bytes,signal=this.assetAbort.signal;
    const promise=(async()=>{
      try{
        let bytes,info,local=false;
        if(this.hdMode&&this.hdPack.has(path)&&!this.hdFailed.has(path)){
          try{
            bytes=await this.hdPack.get(path).blob.arrayBuffer();info=validateHdEffect(bytes);
            if(!info)throw Error("Invalid local effect");local=true;
          }catch{if(generation!==this.assetGeneration)return null;this.hdFailed.add(path);}
        }
        if(generation!==this.assetGeneration)return null;
        if(!local){
          if(!this.hasStock(path))throw Error("Unavailable");
          const r=await fetch(ROOT+path,{signal});if(!r.ok)throw Error("Unavailable");
          bytes=await r.arrayBuffer();if(bytes.byteLength!==expected)throw Error("Unexpected size");
          info=readWavInfo(bytes);if(!info)throw Error("Unexpected stock PCM format");
        }
        if(generation!==this.assetGeneration)return null;
        while(this.rawBytes+bytes.byteLength>MAX_RAW_BYTES&&this.rawCache.size){
          const oldest=this.rawCache.keys().next().value;this.rawBytes-=this.rawCache.get(oldest).bytes.byteLength;this.rawCache.delete(oldest);
        }
        const item={bytes,info,local};this.rawCache.set(path,item);this.rawBytes+=bytes.byteLength;return item;
      }catch{if(generation===this.assetGeneration)this.failed.add(path);return null;}
      finally{if(generation===this.assetGeneration){this.rawPending.delete(path);this.notify();}}
    })();
    this.rawPending.set(path,promise);return promise;
  }
  disableResampler(){
    this.resamplerUnavailable=true;
    this.resampler?.terminate();this.resampler=null;
    for(const entry of this.resamplePending.values()){clearTimeout(entry.timer);entry.reject(Error("Audio worker unavailable"));}
    this.resamplePending.clear();
  }
  async convertPcm(raw){
    // Retain original data for a platform decode fallback. The transferred
    // worker copy is bounded by the effect-size limit and never music/voice.
    if(!this.resamplerUnavailable&&typeof Worker==="function"&&typeof this.context.createBuffer==="function"){
      try{
        if(!this.resampler){
          this.resampler=new Worker(new URL("./replay-audio.js",import.meta.url),{type:"module"});
          this.resampler.onmessage=({data:m})=>{const entry=this.resamplePending.get(m.id);if(!entry)return;clearTimeout(entry.timer);this.resamplePending.delete(m.id);m.error?entry.reject(Error(m.error)):entry.resolve(m.samples);};
          this.resampler.onerror=()=>this.disableResampler();
        }
        const samples=await new Promise((resolve,reject)=>{
          const id=++this.resampleId,bytes=raw.bytes.slice(0);
          const timer=setTimeout(()=>{this.resamplePending.delete(id);reject(Error("Audio conversion timed out"));},10000);
          this.resamplePending.set(id,{resolve,reject,timer});
          try{this.resampler.postMessage({kind:"stockPcm",id,bytes,rate:this.context.sampleRate},[bytes]);}
          catch(e){clearTimeout(timer);this.resamplePending.delete(id);reject(e);}
        });
        if(!(samples instanceof Float32Array)||!samples.length)throw Error("Invalid resampled audio");
        const buffer=this.context.createBuffer(1,samples.length,this.context.sampleRate);buffer.copyToChannel(samples,0);return buffer;
      }catch{this.disableResampler();}
    }
    return this.context.decodeAudioData(raw.bytes.slice(0));
  }
  async warmStart(time){
    if(!this.enabled)return;
    const ready=(async()=>{
      await this.unlock();if(!this.context||(!this.manifest&&!this.hdMode))return;
      const paths=new Set(ambientAt(this.ambientEvents,time).map(s=>s.event.path).filter(path=>this.has(path)&&this.effectEnabled(path)&&!this.failed.has(path)));
      for(let i=lowerBound(this.radioEvents,time);i<this.radioEvents.length&&this.radioEvents[i].time<time+1&&paths.size<MAX_PRELOAD;i++){
        const path=this.radioEvents[i].path;if(this.has(path)&&this.effectEnabled(path)&&!this.failed.has(path))paths.add(path);
      }
      for(const path of this.pickupPaths||[])if(paths.size<MAX_PRELOAD&&this.has(path)&&this.effectEnabled(path)&&!this.failed.has(path))paths.add(path);
      for(let i=lowerBound(this.events,time);i<this.events.length&&this.events[i].time<time+.6&&paths.size<MAX_PRELOAD;i++){
        const path=this.events[i].path;if(this.has(path)&&this.effectEnabled(path))paths.add(path);
      }
      await Promise.all([...paths].map(path=>this.get(path)));
    })();
    await Promise.race([ready,new Promise(resolve=>setTimeout(resolve,450))]);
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
    const generation=this.assetGeneration;
    const promise = (async () => {
      try {
        let raw=await this.getRaw(path,generation);if(!raw||generation!==this.assetGeneration)return null;
        let buffer;
        try{buffer=await this.convertPcm(raw);}catch(error){
          if(generation!==this.assetGeneration||!raw.local)throw error;
          // If the device rejects one local sample, retain the original one.
          this.hdFailed.add(path);const old=this.rawCache.get(path);
          if(old){this.rawBytes-=old.bytes.byteLength;this.rawCache.delete(path);}
          raw=await this.getRaw(path,generation);if(!raw||generation!==this.assetGeneration)return null;
          buffer=await this.convertPcm(raw);
        }
        if(generation!==this.assetGeneration)return null;
        const info=raw.info;
        if (buffer.duration > 30 || buffer.numberOfChannels > 2)
          throw Error("Unexpected effect format");
        const cost = buffer.length * buffer.numberOfChannels * 4;
        if (cost > MAX_CACHE_BYTES) return null;
        while (this.cacheBytes + cost > MAX_CACHE_BYTES && this.cache.size) {
          const oldest = this.cache.keys().next().value;
          this.cacheBytes -= this.cache.get(oldest).cost;
          this.cache.delete(oldest);
        }
        const sample = { buffer, loop: info.loop, bits: info.bits, cost, source:raw.local?"localHD":"stock" };
        this.formats.set(path, {...info,source:sample.source});
        this.cache.set(path, sample);
        this.cacheBytes += cost;
        return sample;
      } catch {
        if(generation===this.assetGeneration)this.failed.add(path);
        return null;
      } finally {
        if(generation===this.assetGeneration){this.pending.delete(path);this.notify();}
      }
    })();
    this.pending.set(path, promise);
    return promise;
  }
  prefetch(time) {
    if (!this.enabled || (!this.manifest&&!this.hdMode)) return;
    const candidates = new Set();
    const eligible = path=>this.has(path)&&this.effectEnabled(path)&&!this.cache.has(path)&&!this.failed.has(path)&&!this.pending.has(path)&&
      (this.context||(!this.rawCache.has(path)&&!this.rawPending.has(path)));
    if(this.resumeAmbientTime!==null)for(const state of ambientAt(this.ambientEvents,this.resumeAmbientTime))
      if(eligible(state.event.path))candidates.add(state.event.path);
    for(let i=lowerBound(this.radioEvents,time);i<this.radioEvents.length&&this.radioEvents[i].time<time+8&&candidates.size<MAX_PRELOAD;i++){
      const path=this.radioEvents[i].path;if(eligible(path))candidates.add(path);
    }
    for(const path of this.pickupPaths||[])if(eligible(path))candidates.add(path);
    for (
      let i = lowerBound(this.events, time);
      i < this.events.length &&
      this.events[i].time < time + 8 &&
      candidates.size < 32;
      i++
    ) {
      const path = this.events[i].path;
      if(eligible(path))candidates.add(path);
    }
    // Keep near-term cues ahead of recording-wide warmup, but warm short
    // frequent samples before distant lookahead. No extra network requests
    // beyond the existing concurrency limits.
    const upcoming=new Set();
    for(let i=lowerBound(this.events,time);i<this.events.length&&this.events[i].time<time+.6;i++){
      const path=this.events[i].path;if(eligible(path))upcoming.add(path);
    }
    const priority=new Set([...upcoming,...(this.detailPaths||[])].filter(eligible));
    // Preserve restored ambient, radio and pickup priority; then short
    // near-term and detail samples, then the remaining lookahead.
    const order=new Set([...candidates].filter(p=>isMapAmbientEffect(p)||isRadioEffect(p)||isPickupEffect(p)).concat([...priority],[...candidates]));
    // Bound network concurrency. Called on animation ticks, so the queue refills.
    for (const path of order) {
      if(this.context){if(this.pending.size>=MAX_PRELOAD)break;void this.get(path);}
      else{if(this.rawPending.size>=MAX_PRELOAD)break;void this.getRaw(path);}
    }
  }
  stop(time = 0, preload = true) {
    this.epoch++;
    this.time = time;
    this.cursor = lowerBound(this.events, time);
    this.resumeAmbientTime=time;
    for (const v of this.voices) {
      try {
        v.source.stop();
      } catch {}
    }
    this.voices.clear();
    this.active.clear();
    if (preload) this.prefetch(time);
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
        soundPosition(v.event,positions),
      );
      v.left.gain.setTargetAtTime(
        effectGain(left,v.bits,this.profile),
        this.context.currentTime,
        0.015,
      );
      v.right.gain.setTargetAtTime(
        effectGain(right,v.bits,this.profile),
        this.context.currentTime,
        0.015,
      );
    }
  }
  channelKey(e, index) {
    return !replacing(e) ? "independent:" + index : channelId(e);
  }
  stopVoice(voice, due) {
    if (due >= voice.endAt) return;
    voice.endAt = due;
    try {
      voice.source.stop(Math.max(this.context.currentTime, due));
    } catch {}
  }
  matchingVoices(e, due, path = false) {
    return [...this.voices].filter(
      (v) =>
        channelId(v.event)===channelId(e) &&
        (!path || v.event.path === e.path) &&
        v.startAt <= due &&
        v.endAt > due,
    );
  }
  schedule(until, speed, nowTime) {
    this.time = nowTime;
    if (
      !this.enabled ||
      !this.context ||
      this.context.state !== "running" ||
      (!this.manifest&&!this.hdMode) ||
      !(speed > 0)
    )
      return;
    this.prefetch(nowTime);
    const epoch = this.epoch,
      now = this.context.currentTime;
    if(this.resumeAmbientTime!==null){
      const seekTime=this.resumeAmbientTime;this.resumeAmbientTime=null;
      for(const resume of ambientAt(this.ambientEvents,seekTime).slice(0,MAX_VOICES)){
        const e=resume.event,key=channelId(e),due=now+(seekTime-nowTime)/speed;
        if(!this.has(e.path)||!this.effectEnabled(e.path))continue;
        const voiceGeneration=this.effectGeneration(e.path);
        const sample=this.cache.get(e.path);
        if(sample)this.play(e,key,sample,due,speed,epoch,resume);
        else if(this.pending.has(e.path)||this.pending.size<MAX_PRELOAD+MAX_PICKUP_PRIORITY)
          void this.get(e.path).then(p=>{if(p&&epoch===this.epoch&&voiceGeneration===this.effectGeneration(e.path))this.play(e,key,p,due,speed,epoch,resume);});
      }
    }
    while (
      this.cursor < this.events.length &&
      this.events[this.cursor].time <= until
    ) {
      const index = this.cursor++,
        e = this.events[index];
      if (!this.effectEnabled(e.path)) continue;
      const voiceGeneration=this.effectGeneration(e.path);
      if (e.time < nowTime - 0.25) {
        this.counters.late++;
        continue;
      }
      const due = now + (e.time - nowTime) / speed;
      const key = this.channelKey(e, index);
      if (e.kind === "stop") {
        for (const v of this.matchingVoices(e, due)) this.stopVoice(v, due);
        continue;
      }
      if (isChange(e)) {
        const v = this.matchingVoices(e, due, true)
          .sort((a, b) => a.startAt - b.startAt)
          .at(-1);
        if (v) {
          if (e.flags & 64) {
            v.event.volume = e.volume;
            const [left, right] = stereoGain(
              v.event,
              this.listener,
              soundPosition(v.event,this.positions),
            );
            v.left.gain.setValueAtTime(
              effectGain(left,v.bits,this.profile),
              Math.max(now, due),
            );
            v.right.gain.setValueAtTime(
              effectGain(right,v.bits,this.profile),
              Math.max(now, due),
            );
          }
          if (e.flags & 128 && e.pitch > 0)
            v.source.playbackRate.setValueAtTime(
              (e.pitch / 100) * speed,
              Math.max(now, due),
            );
          continue;
        }
        // Native S_AlterChannel falls through to a start if no matching
        // sample is playing (except stops, handled above).
      }
      if (e.pitch === 0) continue;
      if (replacing(e))
        for (const v of this.matchingVoices(e, due)) {
          if (!v.event.static || mapStatic(e)) this.stopVoice(v, due);
        }
      if (!this.has(e.path)) {
        this.counters.unavailable++;
        continue;
      }
      const p = this.cache.get(e.path);
      if (p) this.play(e, key, p, due, speed, epoch);
      else if (this.pending.has(e.path) || this.pending.size < MAX_PRELOAD ||
        ((isPickupEffect(e.path)||isMapAmbientEffect(e.path)||isRadioEffect(e.path)||isDetailEffect(e.path))&&this.pending.size<MAX_PRELOAD+MAX_PICKUP_PRIORITY))
        // An already due, real pickup must not be discarded solely because
        // unrelated lookahead decodes are busy. getRaw keeps six concurrent
        // network requests and waits for a slot; late/cutoff gates stay exact.
        void this.get(e.path).then((sample) => {
          if (epoch !== this.epoch || voiceGeneration !== this.effectGeneration(e.path)) return;
          if (sample) this.play(e, key, sample, due, speed, epoch);
          else this.counters.unavailable++;
        });
      else this.counters.budget++;
    }
    const skipped = Object.values(this.counters).reduce((a, b) => a + b, 0);
    if (
      skipped !== this.reportedSkipped &&
      now - (this.lastSkipReport || 0) >= 0.5
    ) {
      this.reportedSkipped = skipped;
      this.lastSkipReport = now;
      this.notify();
    }
  }
  play(e, key, sample, due, speed, epoch, resume=null) {
    if (
      epoch !== this.epoch ||
      !this.enabled ||
      !this.effectEnabled(e.path) ||
      this.context.state !== "running"
    )
      return;
    const now = this.context.currentTime,
      lag = Math.max(0, now - due),
      cutoff = e.endAt === null ? Infinity : due + (e.endAt - (resume?.time??e.time)) / speed;
    if (cutoff <= Math.max(now, due)) {
      if(!resume)this.counters.replaced++;
      return;
    }
    if (lag > 0.25) {
      this.counters.late++;
      return;
    }
    const rate = (e.pitch / 100) * speed;
    if (!(rate > 0)) return;
    let offset = (resume?.offset??0) + lag * rate;
    const loop =
      sample.loop &&
      sample.loop[0] >= 0 &&
      sample.loop[0] < (sample.loop[1] ?? sample.buffer.duration) &&
      (sample.loop[1] ?? sample.buffer.duration) <= sample.buffer.duration+1/(sample.buffer.sampleRate||this.context.sampleRate)
        ? [sample.loop[0], Math.min(sample.loop[1] ?? sample.buffer.duration,sample.buffer.duration)]
        : null;
    if (offset >= (loop?loop[1]:sample.buffer.duration)) {
      if (!loop) {
        if(!resume)this.counters.late++;
        return;
      }
      offset = loop[0] + ((offset - loop[0]) % (loop[1] - loop[0]));
    }
    const [l, r] = stereoGain(
      e,
      this.listener,
      soundPosition(e,this.positions),
    );
    const leftGain = effectGain(l,sample.bits,this.profile),
      rightGain = effectGain(r,sample.bits,this.profile);
    // Native dynamic sounds with zero volume on both channels do not consume
    // a mixer channel. Static sounds can become audible as the camera moves.
    if (!e.static && !leftGain && !rightGain) {
      this.counters.inaudible++;
      return;
    }
    const at = Math.max(now, due),movement=isMovementEffect(e.path),detail=isDetailEffect(e.path);
    // Compare actual audible voices, not merely packet duplicates: do not
    // dephase an isolated cue if another copy was spatially inaudible.
    let phaseOffset=0;
    if(movement&&!loop&&!e.static&&e.entity!==this.listener?.slot&&lag<=.015&&
       [...this.voices].some(v=>!v.event.static&&v.event.path===e.path&&v.event.time===e.time&&v.endAt>at)){
      phaseOffset=movementPhaseOffset(e,sample.buffer.duration-offset);
      // Retain full event duration when a recorded replacement is already
      // imminent. Never use an offset to erase the remaining short cue.
      if(Number.isFinite(cutoff))phaseOffset=Math.min(phaseOffset,Math.max(0,(cutoff-at)*rate-.02));
      offset+=phaseOffset;
    }
    const naturalEnd=loop?Infinity:at+(sample.buffer.duration-offset)/rate,
      end = Math.min(
        cutoff,
        naturalEnd,
      );
    const active = [...this.voices].filter(
      (v) => !v.event.static && v.startAt <= at && v.endAt > at,
    );
    if (!e.static && active.length >= MAX_DYNAMIC_VOICES) {
      // As in the original dynamic mixer, protect own-camera sounds from
      // other entities and replace the voice with shortest remaining life.
      const pick = active
        .filter(
          (v) =>
            (e.source==="recordedRadio"||v.event.source!=="recordedRadio")&&
            (e.source==="recordedRadio"||v.event.entity !== this.listener?.slot ||
            e.entity === this.listener?.slot),
        )
        .sort((a, b) => a.endAt - b.endAt)[0];
      if (!pick) {
        this.counters.budget++;
        return;
      }
      this.stopVoice(pick, at);
    }
    if (this.voices.size >= MAX_VOICES) {
      this.counters.budget++;
      return;
    }
    const source = this.context.createBufferSource(),
      left = this.context.createGain(),
      right = this.context.createGain(),
      merge = this.context.createChannelMerger(2);
    source.buffer = sample.buffer;
    source.playbackRate.value = rate;
    if (loop) {
      source.loop = true;
      [source.loopStart, source.loopEnd] = loop;
    }
    left.gain.value = leftGain;
    right.gain.value = rightGain;
    // Tiny ramps only on an already late/dephased movement attack or a
    // recorded channel replacement. Suppress discontinuity clicks without
    // shifting the timestamp, inventing a transient or extending the cue.
    let envelope=null,output=source;
    if(detail&&this.profile==="enhanced"&&(offset>0||end<naturalEnd)&&end>at){
      const shape=this.context.createGain();
      if(typeof shape.gain.linearRampToValueAtTime==="function"){
        const fadeIn=offset>0?Math.min(.0015,(end-at)/3):0;
        const fadeOut=end<naturalEnd?Math.min(.002,(end-at)/3):0;
        shape.gain.setValueAtTime(fadeIn?0:1,at);
        if(fadeIn)shape.gain.linearRampToValueAtTime(1,at+fadeIn);
        if(fadeOut){shape.gain.setValueAtTime(1,end-fadeOut);shape.gain.linearRampToValueAtTime(0,end);}
        source.connect(shape);output=envelope=shape;
      }
    }
    output.connect(left);
    output.connect(right);
    left.connect(merge, 0, 0);
    right.connect(merge, 0, 1);
    merge.connect(movement&&this.movement?this.movement.input:isKnifeSwingEffect(e.path)&&this.detail?this.detail.knife:isSprayEffect(e.path)&&this.detail?this.detail.spray:this.master);
    const v = {
      source,
      left,
      right,
      envelope,
      phaseOffset,
      key,
      event: { ...e },
      bits: sample.bits,
      startAt: at,
      endAt: end,
    };
    if (!this.active.has(key) || this.active.get(key).startAt <= at)
      this.active.set(key, v);
    this.voices.add(v);
    source.onended = () => {
      try {
        source.disconnect();
        envelope?.disconnect();
        left.disconnect();
        right.disconnect();
        merge.disconnect();
      } catch {}
      this.voices.delete(v);
      if (this.active.get(key) === v) this.active.delete(key);
      this.notify();
    };
    try {
      source.start(at, offset);
      if (
        Number.isFinite(cutoff) &&
        (loop || cutoff < at + (sample.buffer.duration - offset) / rate)
      )
        source.stop(cutoff);
      this.started++;
      this.notify();
    } catch {
      this.voices.delete(v);
      if (this.active.get(key) === v) this.active.delete(key);
    }
  }
}
