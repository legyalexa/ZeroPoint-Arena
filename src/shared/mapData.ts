import type { MapBox, MapDefinition, MapId, SpawnPoint, WaypointNode } from './types.ts';

// ============================================================================
// MAP 1: COMPOUND ZERO (56m x 44m) — Desert-Industrial 3-Lane Compound
// ============================================================================
const COMPOUND_BOXES: MapBox[] = [
  { id: 'wall_north', minX: -28, minY: 0, minZ: -22, maxX: 28, maxY: 5.5, maxZ: -21, material: 'concrete', penetrable: false, penetrationFactor: 0 },
  { id: 'wall_south', minX: -28, minY: 0, minZ: 21, maxX: 28, maxY: 5.5, maxZ: 22, material: 'concrete', penetrable: false, penetrationFactor: 0 },
  { id: 'wall_west', minX: -28, minY: 0, minZ: -21, maxX: -27, maxY: 5.5, maxZ: 21, material: 'concrete', penetrable: false, penetrationFactor: 0 },
  { id: 'wall_east', minX: 27, minY: 0, minZ: -21, maxX: 28, maxY: 5.5, maxZ: 21, material: 'concrete', penetrable: false, penetrationFactor: 0 },

  { id: 'div_w_n', minX: -10.5, minY: 0, minZ: -16.5, maxX: -9.0, maxY: 4.5, maxZ: -7.0, material: 'brick', penetrable: false, penetrationFactor: 0 },
  { id: 'div_w_door_wood', minX: -10.0, minY: 0, minZ: -3.5, maxX: -9.5, maxY: 2.9, maxZ: -0.8, material: 'wood', penetrable: true, penetrationFactor: 0.58 },
  { id: 'div_w_mid', minX: -10.5, minY: 0, minZ: -0.8, maxX: -9.0, maxY: 4.5, maxZ: 4.5, material: 'brick', penetrable: false, penetrationFactor: 0 },
  { id: 'div_w_s', minX: -10.5, minY: 0, minZ: 8.5, maxX: -9.0, maxY: 4.5, maxZ: 16.5, material: 'brick', penetrable: false, penetrationFactor: 0 },

  { id: 'div_e_n', minX: 9.0, minY: 0, minZ: -16.5, maxX: 10.5, maxY: 4.5, maxZ: -8.5, material: 'brick', penetrable: false, penetrationFactor: 0 },
  { id: 'div_e_mid', minX: 9.0, minY: 0, minZ: -4.5, maxX: 10.5, maxY: 4.5, maxZ: 1.5, material: 'brick', penetrable: false, penetrationFactor: 0 },
  { id: 'div_e_plaster', minX: 9.4, minY: 0, minZ: 1.5, maxX: 10.1, maxY: 2.9, maxZ: 4.5, material: 'plaster', penetrable: true, penetrationFactor: 0.45 },
  { id: 'div_e_s', minX: 9.0, minY: 0, minZ: 8.0, maxX: 10.5, maxY: 4.5, maxZ: 16.5, material: 'brick', penetrable: false, penetrationFactor: 0 },

  { id: 'mid_center_pillar', minX: -1.7, minY: 0, minZ: -1.7, maxX: 1.7, maxY: 3.6, maxZ: 1.7, material: 'concrete', penetrable: false, penetrationFactor: 0 },
  { id: 'mid_step_w', minX: -3.2, minY: 0, minZ: -1.2, maxX: -1.7, maxY: 0.45, maxZ: 1.2, material: 'concrete', penetrable: false, penetrationFactor: 0 },
  { id: 'mid_step_e', minX: 1.7, minY: 0, minZ: -1.2, maxX: 3.2, maxY: 0.45, maxZ: 1.2, material: 'concrete', penetrable: false, penetrationFactor: 0 },
  { id: 'mid_crate_nw', minX: -5.4, minY: 0, minZ: -9.8, maxX: -3.4, maxY: 1.65, maxZ: -7.8, material: 'wood', penetrable: true, penetrationFactor: 0.55 },
  { id: 'mid_crate_se', minX: 3.4, minY: 0, minZ: 7.8, maxX: 5.4, maxY: 1.65, maxZ: 9.8, material: 'wood', penetrable: true, penetrationFactor: 0.55 },
  { id: 'mid_plaster_ne', minX: 2.8, minY: 0, minZ: -11.4, maxX: 6.2, maxY: 1.45, maxZ: -10.8, material: 'plaster', penetrable: true, penetrationFactor: 0.45 },
  { id: 'mid_plaster_sw', minX: -6.2, minY: 0, minZ: 10.8, maxX: -2.8, maxY: 1.45, maxZ: 11.4, material: 'plaster', penetrable: true, penetrationFactor: 0.45 },

  { id: 'west_container_1', minX: -22.5, minY: 0, minZ: -2.2, maxX: -18.5, maxY: 2.5, maxZ: 2.2, material: 'metal', penetrable: false, penetrationFactor: 0 },
  { id: 'west_crate_n1', minX: -19.2, minY: 0, minZ: -10.5, maxX: -17.0, maxY: 1.7, maxZ: -8.3, material: 'wood', penetrable: true, penetrationFactor: 0.55 },
  { id: 'west_crate_n2', minX: -24.0, minY: 0, minZ: -13.0, maxX: -22.2, maxY: 1.35, maxZ: -11.2, material: 'wood', penetrable: true, penetrationFactor: 0.55 },
  { id: 'west_crate_s1', minX: -18.5, minY: 0, minZ: 8.5, maxX: -16.2, maxY: 1.7, maxZ: 10.8, material: 'wood', penetrable: true, penetrationFactor: 0.55 },
  { id: 'west_wall_baffle', minX: -27.0, minY: 0, minZ: 4.5, maxX: -23.0, maxY: 3.0, maxZ: 5.5, material: 'brick', penetrable: false, penetrationFactor: 0 },

  { id: 'east_plaster_corner', minX: 16.5, minY: 0, minZ: -4.2, maxX: 20.5, maxY: 2.6, maxZ: -3.6, material: 'plaster', penetrable: true, penetrationFactor: 0.42 },
  { id: 'east_metal_box', minX: 19.5, minY: 0, minZ: 4.5, maxX: 22.4, maxY: 2.2, maxZ: 7.4, material: 'metal', penetrable: false, penetrationFactor: 0 },
  { id: 'east_crate_n', minX: 17.5, minY: 0, minZ: -12.5, maxX: 19.6, maxY: 1.65, maxZ: -10.4, material: 'wood', penetrable: true, penetrationFactor: 0.55 },
  { id: 'east_crate_s', minX: 15.0, minY: 0, minZ: 10.5, maxX: 17.2, maxY: 1.65, maxZ: 12.7, material: 'wood', penetrable: true, penetrationFactor: 0.55 },
  { id: 'east_wall_baffle', minX: 23.0, minY: 0, minZ: -7.0, maxX: 27.0, maxY: 3.0, maxZ: -6.0, material: 'brick', penetrable: false, penetrationFactor: 0 },

  { id: 'rot_nw', minX: -14.5, minY: 0, minZ: -18.5, maxX: -12.5, maxY: 3.2, maxZ: -16.5, material: 'concrete', penetrable: false, penetrationFactor: 0 },
  { id: 'rot_ne', minX: 12.5, minY: 0, minZ: -18.5, maxX: 14.5, maxY: 3.2, maxZ: -16.5, material: 'concrete', penetrable: false, penetrationFactor: 0 },
  { id: 'rot_sw', minX: -14.5, minY: 0, minZ: 16.5, maxX: -12.5, maxY: 3.2, maxZ: 18.5, material: 'concrete', penetrable: false, penetrationFactor: 0 },
  { id: 'rot_se', minX: 12.5, minY: 0, minZ: 16.5, maxX: 14.5, maxY: 3.2, maxZ: 18.5, material: 'concrete', penetrable: false, penetrationFactor: 0 },
  { id: 'rot_mid_n', minX: -1.4, minY: 0, minZ: -16.5, maxX: 1.4, maxY: 2.6, maxZ: -15.2, material: 'concrete', penetrable: false, penetrationFactor: 0 },
  { id: 'rot_mid_s', minX: -1.4, minY: 0, minZ: 15.2, maxX: 1.4, maxY: 2.6, maxZ: 16.5, material: 'concrete', penetrable: false, penetrationFactor: 0 },
];

const COMPOUND_SPAWNS: SpawnPoint[] = [
  { id: 'sp_nw_corner', x: -24.5, y: 0, z: -18.5, yaw: -Math.PI * 0.75, zone: 'North-West' },
  { id: 'sp_n_mid', x: 0.0, y: 0, z: -19.0, yaw: Math.PI, zone: 'North Mid' },
  { id: 'sp_ne_corner', x: 24.5, y: 0, z: -18.5, yaw: Math.PI * 0.75, zone: 'North-East' },
  { id: 'sp_sw_corner', x: -24.5, y: 0, z: 18.5, yaw: -Math.PI * 0.25, zone: 'South-West' },
  { id: 'sp_s_mid', x: 0.0, y: 0, z: 19.0, yaw: 0, zone: 'South Mid' },
  { id: 'sp_se_corner', x: 24.5, y: 0, z: 18.5, yaw: Math.PI * 0.25, zone: 'South-East' },
  { id: 'sp_west_n', x: -24.5, y: 0, z: -6.5, yaw: -Math.PI * 0.5, zone: 'West Lane N' },
  { id: 'sp_west_s', x: -24.5, y: 0, z: 10.5, yaw: -Math.PI * 0.5, zone: 'West Lane S' },
  { id: 'sp_east_n', x: 24.5, y: 0, z: -11.5, yaw: Math.PI * 0.5, zone: 'East Lane N' },
  { id: 'sp_east_s', x: 24.5, y: 0, z: 11.5, yaw: Math.PI * 0.5, zone: 'East Lane S' },
];

const COMPOUND_WAYPOINTS: WaypointNode[] = [
  { id: 'wp_nw_corner', x: -23.0, y: 0, z: -18.5, zone: 'north', neighbors: ['wp_n_west_gate', 'wp_w_north'] },
  { id: 'wp_n_west_gate', x: -11.0, y: 0, z: -19.0, zone: 'north', neighbors: ['wp_nw_corner', 'wp_n_mid', 'wp_w_north'] },
  { id: 'wp_n_mid', x: 0.0, y: 0, z: -19.0, zone: 'north', neighbors: ['wp_n_west_gate', 'wp_n_east_gate', 'wp_mid_n_west', 'wp_mid_n_east'] },
  { id: 'wp_n_east_gate', x: 11.0, y: 0, z: -19.0, zone: 'north', neighbors: ['wp_n_mid', 'wp_ne_corner', 'wp_e_north'] },
  { id: 'wp_ne_corner', x: 23.0, y: 0, z: -18.5, zone: 'north', neighbors: ['wp_n_east_gate', 'wp_e_north'] },

  { id: 'wp_w_north', x: -15.0, y: 0, z: -13.0, zone: 'west', neighbors: ['wp_nw_corner', 'wp_n_west_gate', 'wp_w_conn_n', 'wp_w_outer_n'] },
  { id: 'wp_w_outer_n', x: -24.5, y: 0, z: -6.0, zone: 'west', neighbors: ['wp_w_north', 'wp_w_conn_n', 'wp_w_outer_s'] },
  { id: 'wp_w_conn_n', x: -13.5, y: 0, z: -5.2, zone: 'west', neighbors: ['wp_w_north', 'wp_w_outer_n', 'wp_mid_w_peek', 'wp_w_mid_east'] },
  { id: 'wp_w_mid_east', x: -14.5, y: 0, z: 2.0, zone: 'west', neighbors: ['wp_w_conn_n', 'wp_w_conn_s'] },
  { id: 'wp_w_outer_s', x: -24.5, y: 0, z: 1.0, zone: 'west', neighbors: ['wp_w_outer_n', 'wp_w_south'] },
  { id: 'wp_w_conn_s', x: -13.5, y: 0, z: 6.5, zone: 'west', neighbors: ['wp_w_mid_east', 'wp_w_south', 'wp_mid_s_west'] },
  { id: 'wp_w_south', x: -16.5, y: 0, z: 13.5, zone: 'west', neighbors: ['wp_w_outer_s', 'wp_w_conn_s', 'wp_sw_corner', 'wp_s_west_gate'] },

  { id: 'wp_mid_n_west', x: -5.5, y: 0, z: -12.5, zone: 'mid', neighbors: ['wp_n_mid', 'wp_mid_w_peek', 'wp_mid_n_east'] },
  { id: 'wp_mid_n_east', x: 5.5, y: 0, z: -13.5, zone: 'mid', neighbors: ['wp_n_mid', 'wp_mid_n_west', 'wp_mid_e_peek'] },
  { id: 'wp_mid_w_peek', x: -5.5, y: 0, z: -5.2, zone: 'mid', neighbors: ['wp_mid_n_west', 'wp_w_conn_n', 'wp_mid_center_w', 'wp_mid_center_e'] },
  { id: 'wp_mid_e_peek', x: 5.5, y: 0, z: -6.5, zone: 'mid', neighbors: ['wp_mid_n_east', 'wp_e_conn_n', 'wp_mid_center_e'] },
  { id: 'wp_mid_center_w', x: -5.2, y: 0, z: 0.0, zone: 'mid', neighbors: ['wp_mid_w_peek', 'wp_mid_s_west'] },
  { id: 'wp_mid_center_e', x: 5.2, y: 0, z: 0.0, zone: 'mid', neighbors: ['wp_mid_e_peek', 'wp_mid_w_peek', 'wp_mid_s_east'] },
  { id: 'wp_mid_s_west', x: -5.5, y: 0, z: 6.5, zone: 'mid', neighbors: ['wp_mid_center_w', 'wp_w_conn_s', 'wp_s_mid'] },
  { id: 'wp_mid_s_east', x: 5.5, y: 0, z: 6.2, zone: 'mid', neighbors: ['wp_mid_center_e', 'wp_e_conn_s', 'wp_s_mid'] },

  { id: 'wp_e_north', x: 15.0, y: 0, z: -13.5, zone: 'east', neighbors: ['wp_ne_corner', 'wp_n_east_gate', 'wp_e_conn_n', 'wp_e_outer_n'] },
  { id: 'wp_e_outer_n', x: 24.0, y: 0, z: -9.5, zone: 'east', neighbors: ['wp_e_north', 'wp_e_conn_n', 'wp_e_outer_mid'] },
  { id: 'wp_e_conn_n', x: 13.5, y: 0, z: -6.5, zone: 'east', neighbors: ['wp_e_north', 'wp_e_outer_n', 'wp_mid_e_peek', 'wp_e_mid'] },
  { id: 'wp_e_mid', x: 14.0, y: 0, z: 0.5, zone: 'east', neighbors: ['wp_e_conn_n', 'wp_e_conn_s', 'wp_e_outer_mid'] },
  { id: 'wp_e_outer_mid', x: 24.5, y: 0, z: 0.5, zone: 'east', neighbors: ['wp_e_outer_n', 'wp_e_mid', 'wp_e_outer_s'] },
  { id: 'wp_e_conn_s', x: 13.5, y: 0, z: 6.2, zone: 'east', neighbors: ['wp_e_mid', 'wp_mid_s_east', 'wp_e_south'] },
  { id: 'wp_e_outer_s', x: 24.5, y: 0, z: 10.5, zone: 'east', neighbors: ['wp_e_outer_mid', 'wp_e_south', 'wp_se_corner'] },
  { id: 'wp_e_south', x: 16.5, y: 0, z: 14.5, zone: 'east', neighbors: ['wp_e_conn_s', 'wp_e_outer_s', 'wp_s_east_gate'] },

  { id: 'wp_sw_corner', x: -23.0, y: 0, z: 18.5, zone: 'south', neighbors: ['wp_w_south', 'wp_s_west_gate'] },
  { id: 'wp_s_west_gate', x: -11.0, y: 0, z: 19.0, zone: 'south', neighbors: ['wp_sw_corner', 'wp_w_south', 'wp_s_mid'] },
  { id: 'wp_s_mid', x: 0.0, y: 0, z: 19.0, zone: 'south', neighbors: ['wp_s_west_gate', 'wp_s_east_gate', 'wp_mid_s_west', 'wp_mid_s_east'] },
  { id: 'wp_s_east_gate', x: 11.0, y: 0, z: 19.0, zone: 'south', neighbors: ['wp_s_mid', 'wp_e_south', 'wp_se_corner'] },
  { id: 'wp_se_corner', x: 23.0, y: 0, z: 18.5, zone: 'south', neighbors: ['wp_s_east_gate', 'wp_e_outer_s'] },
];

// ============================================================================
// MAP 2: FOUNDRY NINE (58m x 46m) — Industrial Smelting Works (Dusk Amber)
// ============================================================================
const FOUNDRY_BOXES: MapBox[] = [
  { id: 'f_wall_n', minX: -29, minY: 0, minZ: -23, maxX: 29, maxY: 6.0, maxZ: -22, material: 'metal', penetrable: false, penetrationFactor: 0 },
  { id: 'f_wall_s', minX: -29, minY: 0, minZ: 22, maxX: 29, maxY: 6.0, maxZ: 23, material: 'metal', penetrable: false, penetrationFactor: 0 },
  { id: 'f_wall_w', minX: -29, minY: 0, minZ: -22, maxX: -28, maxY: 6.0, maxZ: 22, material: 'metal', penetrable: false, penetrationFactor: 0 },
  { id: 'f_wall_e', minX: 28, minY: 0, minZ: -22, maxX: 29, maxY: 6.0, maxZ: 22, material: 'metal', penetrable: false, penetrationFactor: 0 },

  // West Gantry Divider (X: -11.5..-10.0) with central & dual flank connectors
  { id: 'f_div_wn', minX: -11.5, minY: 0, minZ: -17.0, maxX: -10.0, maxY: 4.8, maxZ: -9.5, material: 'brick', penetrable: false, penetrationFactor: 0 },
  { id: 'f_div_w_plaster', minX: -11.1, minY: 0, minZ: -5.5, maxX: -10.4, maxY: 3.0, maxZ: -2.0, material: 'plaster', penetrable: true, penetrationFactor: 0.44 },
  { id: 'f_div_w_mid', minX: -11.5, minY: 0, minZ: -2.0, maxX: -10.0, maxY: 4.8, maxZ: 2.0, material: 'metal', penetrable: false, penetrationFactor: 0 },
  { id: 'f_div_w_wood', minX: -11.0, minY: 0, minZ: 2.0, maxX: -10.4, maxY: 3.0, maxZ: 5.5, material: 'wood', penetrable: true, penetrationFactor: 0.56 },
  { id: 'f_div_ws', minX: -11.5, minY: 0, minZ: 9.5, maxX: -10.0, maxY: 4.8, maxZ: 17.0, material: 'brick', penetrable: false, penetrationFactor: 0 },

  // East Smelter Divider (X: +10.0..+11.5)
  { id: 'f_div_en', minX: 10.0, minY: 0, minZ: -17.0, maxX: 11.5, maxY: 4.8, maxZ: -9.5, material: 'brick', penetrable: false, penetrationFactor: 0 },
  { id: 'f_div_e_wood', minX: 10.4, minY: 0, minZ: -5.5, maxX: 11.0, maxY: 3.0, maxZ: -2.0, material: 'wood', penetrable: true, penetrationFactor: 0.56 },
  { id: 'f_div_e_mid', minX: 10.0, minY: 0, minZ: -2.0, maxX: 11.5, maxY: 4.8, maxZ: 2.0, material: 'metal', penetrable: false, penetrationFactor: 0 },
  { id: 'f_div_e_plaster', minX: 10.4, minY: 0, minZ: 2.0, maxX: 11.1, maxY: 3.0, maxZ: 5.5, material: 'plaster', penetrable: true, penetrationFactor: 0.44 },
  { id: 'f_div_es', minX: 10.0, minY: 0, minZ: 9.5, maxX: 11.5, maxY: 4.8, maxZ: 17.0, material: 'brick', penetrable: false, penetrationFactor: 0 },

  // Elevated Mid Furnace Deck (0.45m step-up!) + Blast Furnace Monolith
  { id: 'f_mid_deck', minX: -4.2, minY: 0, minZ: -4.2, maxX: 4.2, maxY: 0.45, maxZ: 4.2, material: 'metal', penetrable: false, penetrationFactor: 0 },
  { id: 'f_mid_furnace', minX: -1.6, minY: 0, minZ: -1.6, maxX: 1.6, maxY: 4.0, maxZ: 1.6, material: 'brick', penetrable: false, penetrationFactor: 0 },
  { id: 'f_mid_wood_n', minX: -5.2, minY: 0, minZ: -11.5, maxX: -2.6, maxY: 1.65, maxZ: -9.8, material: 'wood', penetrable: true, penetrationFactor: 0.55 },
  { id: 'f_mid_wood_s', minX: 2.6, minY: 0, minZ: 9.8, maxX: 5.2, maxY: 1.65, maxZ: 11.5, material: 'wood', penetrable: true, penetrationFactor: 0.55 },
  { id: 'f_mid_tank_ne', minX: 3.4, minY: 0, minZ: -12.0, maxX: 5.8, maxY: 2.1, maxZ: -9.6, material: 'metal', penetrable: false, penetrationFactor: 0 },
  { id: 'f_mid_tank_sw', minX: -5.8, minY: 0, minZ: 9.6, maxX: -3.4, maxY: 2.1, maxZ: 12.0, material: 'metal', penetrable: false, penetrationFactor: 0 },

  // West Turbine Hall Cover
  { id: 'f_w_turbine_1', minX: -22.5, minY: 0, minZ: -8.5, maxX: -18.5, maxY: 2.6, maxZ: -5.5, material: 'metal', penetrable: false, penetrationFactor: 0 },
  { id: 'f_w_turbine_2', minX: -22.5, minY: 0, minZ: 5.5, maxX: -18.5, maxY: 2.6, maxZ: 8.5, material: 'metal', penetrable: false, penetrationFactor: 0 },
  { id: 'f_w_crate_mid', minX: -19.5, minY: 0, minZ: -1.2, maxX: -17.3, maxY: 1.6, maxZ: 1.2, material: 'wood', penetrable: true, penetrationFactor: 0.55 },
  { id: 'f_w_office_plaster', minX: -28.0, minY: 0, minZ: -0.4, maxX: -23.5, maxY: 2.8, maxZ: 0.4, material: 'plaster', penetrable: true, penetrationFactor: 0.44 },

  // East Smelter Bay Cover
  { id: 'f_e_ingot_1', minX: 18.5, minY: 0, minZ: -8.5, maxX: 22.5, maxY: 2.4, maxZ: -5.5, material: 'concrete', penetrable: false, penetrationFactor: 0 },
  { id: 'f_e_ingot_2', minX: 18.5, minY: 0, minZ: 5.5, maxX: 22.5, maxY: 2.4, maxZ: 8.5, material: 'concrete', penetrable: false, penetrationFactor: 0 },
  { id: 'f_e_crate_mid', minX: 17.3, minY: 0, minZ: -1.2, maxX: 19.5, maxY: 1.6, maxZ: 1.2, material: 'wood', penetrable: true, penetrationFactor: 0.55 },
  { id: 'f_e_baffle', minX: 23.5, minY: 0, minZ: -0.4, maxX: 28.0, maxY: 2.8, maxZ: 0.4, material: 'plaster', penetrable: true, penetrationFactor: 0.44 },

  // North & South Rotation Breakers
  { id: 'f_rot_nw', minX: -15.5, minY: 0, minZ: -19.5, maxX: -13.5, maxY: 3.2, maxZ: -17.5, material: 'concrete', penetrable: false, penetrationFactor: 0 },
  { id: 'f_rot_ne', minX: 13.5, minY: 0, minZ: -19.5, maxX: 15.5, maxY: 3.2, maxZ: -17.5, material: 'concrete', penetrable: false, penetrationFactor: 0 },
  { id: 'f_rot_sw', minX: -15.5, minY: 0, minZ: 17.5, maxX: -13.5, maxY: 3.2, maxZ: 19.5, material: 'concrete', penetrable: false, penetrationFactor: 0 },
  { id: 'f_rot_se', minX: 13.5, minY: 0, minZ: 17.5, maxX: 15.5, maxY: 3.2, maxZ: 19.5, material: 'concrete', penetrable: false, penetrationFactor: 0 },
  { id: 'f_rot_mid_n', minX: -1.8, minY: 0, minZ: -17.8, maxX: 1.8, maxY: 2.5, maxZ: -16.4, material: 'metal', penetrable: false, penetrationFactor: 0 },
  { id: 'f_rot_mid_s', minX: -1.8, minY: 0, minZ: 16.4, maxX: 1.8, maxY: 2.5, maxZ: 17.8, material: 'metal', penetrable: false, penetrationFactor: 0 },
];

const FOUNDRY_SPAWNS: SpawnPoint[] = [
  { id: 'f_sp_nw', x: -25.0, y: 0, z: -19.5, yaw: -Math.PI * 0.75, zone: 'NW Foundry' },
  { id: 'f_sp_nm', x: 0.0, y: 0, z: -20.0, yaw: Math.PI, zone: 'North Gate' },
  { id: 'f_sp_ne', x: 25.0, y: 0, z: -19.5, yaw: Math.PI * 0.75, zone: 'NE Smelter' },
  { id: 'f_sp_sw', x: -25.0, y: 0, z: 19.5, yaw: -Math.PI * 0.25, zone: 'SW Turbine' },
  { id: 'f_sp_sm', x: 0.0, y: 0, z: 20.0, yaw: 0, zone: 'South Gate' },
  { id: 'f_sp_se', x: 25.0, y: 0, z: 19.5, yaw: Math.PI * 0.25, zone: 'SE Smelter' },
  { id: 'f_sp_wn', x: -25.5, y: 0, z: -10.5, yaw: -Math.PI * 0.5, zone: 'West N' },
  { id: 'f_sp_ws', x: -25.5, y: 0, z: 10.5, yaw: -Math.PI * 0.5, zone: 'West S' },
  { id: 'f_sp_en', x: 25.5, y: 0, z: -10.5, yaw: Math.PI * 0.5, zone: 'East N' },
  { id: 'f_sp_es', x: 25.5, y: 0, z: 10.5, yaw: Math.PI * 0.5, zone: 'East S' },
];

const FOUNDRY_WAYPOINTS: WaypointNode[] = [
  { id: 'f_wp_nw', x: -24.0, y: 0, z: -19.5, zone: 'north', neighbors: ['f_wp_n_wgate', 'f_wp_wn'] },
  { id: 'f_wp_n_wgate', x: -11.0, y: 0, z: -19.8, zone: 'north', neighbors: ['f_wp_nw', 'f_wp_nm', 'f_wp_wn'] },
  { id: 'f_wp_nm', x: 0.0, y: 0, z: -19.8, zone: 'north', neighbors: ['f_wp_n_wgate', 'f_wp_n_egate', 'f_wp_mid_nw', 'f_wp_mid_ne'] },
  { id: 'f_wp_n_egate', x: 11.0, y: 0, z: -19.8, zone: 'north', neighbors: ['f_wp_nm', 'f_wp_ne', 'f_wp_en'] },
  { id: 'f_wp_ne', x: 24.0, y: 0, z: -19.5, zone: 'north', neighbors: ['f_wp_n_egate', 'f_wp_en'] },

  { id: 'f_wp_wn', x: -15.5, y: 0, z: -13.5, zone: 'west', neighbors: ['f_wp_nw', 'f_wp_n_wgate', 'f_wp_w_conn_n', 'f_wp_w_out_n'] },
  { id: 'f_wp_w_out_n', x: -25.2, y: 0, z: -7.0, zone: 'west', neighbors: ['f_wp_wn', 'f_wp_w_conn_n'] },
  { id: 'f_wp_w_conn_n', x: -14.5, y: 0, z: -7.2, zone: 'west', neighbors: ['f_wp_wn', 'f_wp_w_out_n', 'f_wp_mid_w', 'f_wp_w_mid'] },
  { id: 'f_wp_w_mid', x: -14.5, y: 0, z: 0.0, zone: 'west', neighbors: ['f_wp_w_conn_n', 'f_wp_w_conn_s'] },
  { id: 'f_wp_w_conn_s', x: -14.5, y: 0, z: 7.2, zone: 'west', neighbors: ['f_wp_w_mid', 'f_wp_ws', 'f_wp_mid_sw', 'f_wp_w_out_s'] },
  { id: 'f_wp_w_out_s', x: -25.2, y: 0, z: 7.0, zone: 'west', neighbors: ['f_wp_w_conn_s', 'f_wp_ws'] },
  { id: 'f_wp_ws', x: -15.5, y: 0, z: 13.5, zone: 'west', neighbors: ['f_wp_w_conn_s', 'f_wp_w_out_s', 'f_wp_sw', 'f_wp_s_wgate'] },

  { id: 'f_wp_mid_nw', x: -6.5, y: 0, z: -14.0, zone: 'mid', neighbors: ['f_wp_nm', 'f_wp_mid_w', 'f_wp_mid_ne'] },
  { id: 'f_wp_mid_ne', x: 6.5, y: 0, z: -14.0, zone: 'mid', neighbors: ['f_wp_nm', 'f_wp_mid_nw', 'f_wp_mid_e'] },
  { id: 'f_wp_mid_w', x: -6.8, y: 0, z: -7.2, zone: 'mid', neighbors: ['f_wp_mid_nw', 'f_wp_w_conn_n', 'f_wp_mid_cw'] },
  { id: 'f_wp_mid_e', x: 6.8, y: 0, z: -7.2, zone: 'mid', neighbors: ['f_wp_mid_ne', 'f_wp_e_conn_n', 'f_wp_mid_ce'] },
  { id: 'f_wp_mid_cw', x: -5.8, y: 0, z: 0.0, zone: 'mid', neighbors: ['f_wp_mid_w', 'f_wp_mid_sw'] },
  { id: 'f_wp_mid_ce', x: 5.8, y: 0, z: 0.0, zone: 'mid', neighbors: ['f_wp_mid_e', 'f_wp_mid_se'] },
  { id: 'f_wp_mid_sw', x: -6.8, y: 0, z: 7.2, zone: 'mid', neighbors: ['f_wp_mid_cw', 'f_wp_w_conn_s', 'f_wp_mid_se', 'f_wp_sm'] },
  { id: 'f_wp_mid_se', x: 6.8, y: 0, z: 7.2, zone: 'mid', neighbors: ['f_wp_mid_ce', 'f_wp_e_conn_s', 'f_wp_mid_sw', 'f_wp_sm'] },

  { id: 'f_wp_en', x: 15.5, y: 0, z: -13.5, zone: 'east', neighbors: ['f_wp_ne', 'f_wp_n_egate', 'f_wp_e_conn_n', 'f_wp_e_out_n'] },
  { id: 'f_wp_e_out_n', x: 25.2, y: 0, z: -7.0, zone: 'east', neighbors: ['f_wp_en', 'f_wp_e_conn_n'] },
  { id: 'f_wp_e_conn_n', x: 14.5, y: 0, z: -7.2, zone: 'east', neighbors: ['f_wp_en', 'f_wp_e_out_n', 'f_wp_mid_e', 'f_wp_e_mid'] },
  { id: 'f_wp_e_mid', x: 14.5, y: 0, z: 0.0, zone: 'east', neighbors: ['f_wp_e_conn_n', 'f_wp_e_conn_s'] },
  { id: 'f_wp_e_conn_s', x: 14.5, y: 0, z: 7.2, zone: 'east', neighbors: ['f_wp_e_mid', 'f_wp_es', 'f_wp_mid_se', 'f_wp_e_out_s'] },
  { id: 'f_wp_e_out_s', x: 25.2, y: 0, z: 7.0, zone: 'east', neighbors: ['f_wp_e_conn_s', 'f_wp_es'] },
  { id: 'f_wp_es', x: 15.5, y: 0, z: 13.5, zone: 'east', neighbors: ['f_wp_e_conn_s', 'f_wp_e_out_s', 'f_wp_se', 'f_wp_s_egate'] },

  { id: 'f_wp_sw', x: -24.0, y: 0, z: 19.5, zone: 'south', neighbors: ['f_wp_ws', 'f_wp_s_wgate'] },
  { id: 'f_wp_s_wgate', x: -11.0, y: 0, z: 19.8, zone: 'south', neighbors: ['f_wp_sw', 'f_wp_ws', 'f_wp_sm'] },
  { id: 'f_wp_sm', x: 0.0, y: 0, z: 19.8, zone: 'south', neighbors: ['f_wp_s_wgate', 'f_wp_s_egate', 'f_wp_mid_sw', 'f_wp_mid_se'] },
  { id: 'f_wp_s_egate', x: 11.0, y: 0, z: 19.8, zone: 'south', neighbors: ['f_wp_sm', 'f_wp_es', 'f_wp_se'] },
  { id: 'f_wp_se', x: 24.0, y: 0, z: 19.5, zone: 'south', neighbors: ['f_wp_s_egate', 'f_wp_es'] },
];

// ============================================================================
// MAP 3: FROSTLINE OUTPOST (54m x 46m) — Alpine Research Station (Arctic Daylight)
// ============================================================================
const FROSTLINE_BOXES: MapBox[] = [
  { id: 'a_wall_n', minX: -27, minY: 0, minZ: -23, maxX: 27, maxY: 5.5, maxZ: -22, material: 'concrete', penetrable: false, penetrationFactor: 0 },
  { id: 'a_wall_s', minX: -27, minY: 0, minZ: 22, maxX: 27, maxY: 5.5, maxZ: 23, material: 'concrete', penetrable: false, penetrationFactor: 0 },
  { id: 'a_wall_w', minX: -27, minY: 0, minZ: -22, maxX: -26, maxY: 5.5, maxZ: 22, material: 'concrete', penetrable: false, penetrationFactor: 0 },
  { id: 'a_wall_e', minX: 26, minY: 0, minZ: -22, maxX: 27, maxY: 5.5, maxZ: 22, material: 'concrete', penetrable: false, penetrationFactor: 0 },

  // West Radar Partition (X: -10.0..-8.5)
  { id: 'a_div_wn', minX: -10.0, minY: 0, minZ: -17.0, maxX: -8.5, maxY: 4.4, maxZ: -10.0, material: 'concrete', penetrable: false, penetrationFactor: 0 },
  { id: 'a_div_w_mid', minX: -10.0, minY: 0, minZ: -5.5, maxX: -8.5, maxY: 4.4, maxZ: 5.5, material: 'concrete', penetrable: false, penetrationFactor: 0 },
  { id: 'a_div_ws', minX: -10.0, minY: 0, minZ: 10.0, maxX: -8.5, maxY: 4.4, maxZ: 17.0, material: 'concrete', penetrable: false, penetrationFactor: 0 },

  // East Cryo Lab Partition (X: +8.5..+10.0)
  { id: 'a_div_en', minX: 8.5, minY: 0, minZ: -17.0, maxX: 10.0, maxY: 4.4, maxZ: -10.0, material: 'concrete', penetrable: false, penetrationFactor: 0 },
  { id: 'a_div_e_mid', minX: 8.5, minY: 0, minZ: -5.5, maxX: 10.0, maxY: 4.4, maxZ: 5.5, material: 'concrete', penetrable: false, penetrationFactor: 0 },
  { id: 'a_div_es', minX: 8.5, minY: 0, minZ: 10.0, maxX: 10.0, maxY: 4.4, maxZ: 17.0, material: 'concrete', penetrable: false, penetrationFactor: 0 },

  // Open High-Stakes Mid Sniper Sightline + Dual Timber Shutters & Low Bunkers
  { id: 'a_mid_bunker_w', minX: -5.2, minY: 0, minZ: -2.0, maxX: -2.2, maxY: 1.45, maxZ: 2.0, material: 'concrete', penetrable: false, penetrationFactor: 0 },
  { id: 'a_mid_bunker_e', minX: 2.2, minY: 0, minZ: -2.0, maxX: 5.2, maxY: 1.45, maxZ: 2.0, material: 'concrete', penetrable: false, penetrationFactor: 0 },
  { id: 'a_mid_shutter_n', minX: -2.0, minY: 0, minZ: -9.5, maxX: 2.0, maxY: 2.4, maxZ: -8.9, material: 'wood', penetrable: true, penetrationFactor: 0.56 },
  { id: 'a_mid_shutter_s', minX: -2.0, minY: 0, minZ: 8.9, maxX: 2.0, maxY: 2.4, maxZ: 9.5, material: 'wood', penetrable: true, penetrationFactor: 0.56 },

  // West Radar Array Cover
  { id: 'a_w_pod_1', minX: -20.5, minY: 0, minZ: -12.0, maxX: -17.5, maxY: 2.3, maxZ: -8.5, material: 'metal', penetrable: false, penetrationFactor: 0 },
  { id: 'a_w_pod_2', minX: -20.5, minY: 0, minZ: 8.5, maxX: -17.5, maxY: 2.3, maxZ: 12.0, material: 'metal', penetrable: false, penetrationFactor: 0 },
  { id: 'a_w_plaster', minX: -21.0, minY: 0, minZ: -0.4, maxX: -15.5, maxY: 2.7, maxZ: 0.4, material: 'plaster', penetrable: true, penetrationFactor: 0.44 },
  { id: 'a_w_crate', minX: -24.5, minY: 0, minZ: -2.5, maxX: -22.5, maxY: 1.55, maxZ: 2.5, material: 'wood', penetrable: true, penetrationFactor: 0.55 },

  // East Cryo Lab Cover
  { id: 'a_e_pod_1', minX: 17.5, minY: 0, minZ: -12.0, maxX: 20.5, maxY: 2.3, maxZ: -8.5, material: 'metal', penetrable: false, penetrationFactor: 0 },
  { id: 'a_e_pod_2', minX: 17.5, minY: 0, minZ: 8.5, maxX: 20.5, maxY: 2.3, maxZ: 12.0, material: 'metal', penetrable: false, penetrationFactor: 0 },
  { id: 'a_e_plaster', minX: 15.5, minY: 0, minZ: -0.4, maxX: 21.0, maxY: 2.7, maxZ: 0.4, material: 'plaster', penetrable: true, penetrationFactor: 0.44 },
  { id: 'a_e_crate', minX: 22.5, minY: 0, minZ: -2.5, maxX: 24.5, maxY: 1.55, maxZ: 2.5, material: 'wood', penetrable: true, penetrationFactor: 0.55 },

  // Rotation Sightline Pillars
  { id: 'a_rot_nw', minX: -14.5, minY: 0, minZ: -19.5, maxX: -12.5, maxY: 3.0, maxZ: -17.5, material: 'concrete', penetrable: false, penetrationFactor: 0 },
  { id: 'a_rot_ne', minX: 12.5, minY: 0, minZ: -19.5, maxX: 14.5, maxY: 3.0, maxZ: -17.5, material: 'concrete', penetrable: false, penetrationFactor: 0 },
  { id: 'a_rot_sw', minX: -14.5, minY: 0, minZ: 17.5, maxX: -12.5, maxY: 3.0, maxZ: 19.5, material: 'concrete', penetrable: false, penetrationFactor: 0 },
  { id: 'a_rot_se', minX: 12.5, minY: 0, minZ: 17.5, maxX: 14.5, maxY: 3.0, maxZ: 19.5, material: 'concrete', penetrable: false, penetrationFactor: 0 },
  { id: 'a_rot_mn', minX: -4.2, minY: 0, minZ: -16.8, maxX: -2.0, maxY: 2.4, maxZ: -15.4, material: 'wood', penetrable: true, penetrationFactor: 0.55 },
  { id: 'a_rot_ms', minX: 2.0, minY: 0, minZ: 15.4, maxX: 4.2, maxY: 2.4, maxZ: 16.8, material: 'wood', penetrable: true, penetrationFactor: 0.55 },
];

const FROSTLINE_SPAWNS: SpawnPoint[] = [
  { id: 'a_sp_nw', x: -23.5, y: 0, z: -19.5, yaw: -Math.PI * 0.75, zone: 'NW Radar' },
  { id: 'a_sp_nm', x: 0.0, y: 0, z: -20.0, yaw: Math.PI, zone: 'North Pass' },
  { id: 'a_sp_ne', x: 23.5, y: 0, z: -19.5, yaw: Math.PI * 0.75, zone: 'NE Cryo' },
  { id: 'a_sp_sw', x: -23.5, y: 0, z: 19.5, yaw: -Math.PI * 0.25, zone: 'SW Radar' },
  { id: 'a_sp_sm', x: 0.0, y: 0, z: 20.0, yaw: 0, zone: 'South Pass' },
  { id: 'a_sp_se', x: 23.5, y: 0, z: 19.5, yaw: Math.PI * 0.25, zone: 'SE Cryo' },
  { id: 'a_sp_wn', x: -23.5, y: 0, z: -7.0, yaw: -Math.PI * 0.5, zone: 'West N' },
  { id: 'a_sp_ws', x: -23.5, y: 0, z: 7.0, yaw: -Math.PI * 0.5, zone: 'West S' },
  { id: 'a_sp_en', x: 23.5, y: 0, z: -7.0, yaw: Math.PI * 0.5, zone: 'East N' },
  { id: 'a_sp_es', x: 23.5, y: 0, z: 7.0, yaw: Math.PI * 0.5, zone: 'East S' },
];

const FROSTLINE_WAYPOINTS: WaypointNode[] = [
  { id: 'a_wp_nw', x: -22.5, y: 0, z: -19.5, zone: 'north', neighbors: ['a_wp_n_wgate', 'a_wp_wn'] },
  { id: 'a_wp_n_wgate', x: -9.5, y: 0, z: -19.5, zone: 'north', neighbors: ['a_wp_nw', 'a_wp_nm', 'a_wp_wn'] },
  { id: 'a_wp_nm', x: 0.0, y: 0, z: -19.5, zone: 'north', neighbors: ['a_wp_n_wgate', 'a_wp_n_egate', 'a_wp_mid_n'] },
  { id: 'a_wp_n_egate', x: 9.5, y: 0, z: -19.5, zone: 'north', neighbors: ['a_wp_nm', 'a_wp_ne', 'a_wp_en'] },
  { id: 'a_wp_ne', x: 22.5, y: 0, z: -19.5, zone: 'north', neighbors: ['a_wp_n_egate', 'a_wp_en'] },

  { id: 'a_wp_wn', x: -14.0, y: 0, z: -14.0, zone: 'west', neighbors: ['a_wp_nw', 'a_wp_n_wgate', 'a_wp_w_conn_n', 'a_wp_w_out_n'] },
  { id: 'a_wp_w_out_n', x: -23.5, y: 0, z: -6.5, zone: 'west', neighbors: ['a_wp_wn', 'a_wp_w_conn_n'] },
  { id: 'a_wp_w_conn_n', x: -13.0, y: 0, z: -7.5, zone: 'west', neighbors: ['a_wp_wn', 'a_wp_w_out_n', 'a_wp_mid_nw', 'a_wp_w_mid'] },
  { id: 'a_wp_w_mid', x: -13.0, y: 0, z: 0.0, zone: 'west', neighbors: ['a_wp_w_conn_n', 'a_wp_w_conn_s'] },
  { id: 'a_wp_w_conn_s', x: -13.0, y: 0, z: 7.5, zone: 'west', neighbors: ['a_wp_w_mid', 'a_wp_ws', 'a_wp_mid_sw', 'a_wp_w_out_s'] },
  { id: 'a_wp_w_out_s', x: -23.5, y: 0, z: 6.5, zone: 'west', neighbors: ['a_wp_w_conn_s', 'a_wp_ws'] },
  { id: 'a_wp_ws', x: -14.0, y: 0, z: 14.0, zone: 'west', neighbors: ['a_wp_w_conn_s', 'a_wp_w_out_s', 'a_wp_sw', 'a_wp_s_wgate'] },

  { id: 'a_wp_mid_n', x: 0.0, y: 0, z: -13.5, zone: 'mid', neighbors: ['a_wp_nm', 'a_wp_mid_nw', 'a_wp_mid_ne'] },
  { id: 'a_wp_mid_nw', x: -5.5, y: 0, z: -7.5, zone: 'mid', neighbors: ['a_wp_mid_n', 'a_wp_w_conn_n', 'a_wp_mid_c'] },
  { id: 'a_wp_mid_ne', x: 5.5, y: 0, z: -7.5, zone: 'mid', neighbors: ['a_wp_mid_n', 'a_wp_e_conn_n', 'a_wp_mid_c'] },
  { id: 'a_wp_mid_c', x: 0.0, y: 0, z: 0.0, zone: 'mid', neighbors: ['a_wp_mid_nw', 'a_wp_mid_ne', 'a_wp_mid_sw', 'a_wp_mid_se'] },
  { id: 'a_wp_mid_sw', x: -5.5, y: 0, z: 7.5, zone: 'mid', neighbors: ['a_wp_mid_c', 'a_wp_w_conn_s', 'a_wp_mid_s'] },
  { id: 'a_wp_mid_se', x: 5.5, y: 0, z: 7.5, zone: 'mid', neighbors: ['a_wp_mid_c', 'a_wp_e_conn_s', 'a_wp_mid_s'] },
  { id: 'a_wp_mid_s', x: 0.0, y: 0, z: 13.5, zone: 'mid', neighbors: ['a_wp_mid_sw', 'a_wp_mid_se', 'a_wp_sm'] },

  { id: 'a_wp_en', x: 14.0, y: 0, z: -14.0, zone: 'east', neighbors: ['a_wp_ne', 'a_wp_n_egate', 'a_wp_e_conn_n', 'a_wp_e_out_n'] },
  { id: 'a_wp_e_out_n', x: 23.5, y: 0, z: -6.5, zone: 'east', neighbors: ['a_wp_en', 'a_wp_e_conn_n'] },
  { id: 'a_wp_e_conn_n', x: 13.0, y: 0, z: -7.5, zone: 'east', neighbors: ['a_wp_en', 'a_wp_e_out_n', 'a_wp_mid_ne', 'a_wp_e_mid'] },
  { id: 'a_wp_e_mid', x: 13.0, y: 0, z: 0.0, zone: 'east', neighbors: ['a_wp_e_conn_n', 'a_wp_e_conn_s'] },
  { id: 'a_wp_e_conn_s', x: 13.0, y: 0, z: 7.5, zone: 'east', neighbors: ['a_wp_e_mid', 'a_wp_es', 'a_wp_mid_se', 'a_wp_e_out_s'] },
  { id: 'a_wp_e_out_s', x: 23.5, y: 0, z: 6.5, zone: 'east', neighbors: ['a_wp_e_conn_s', 'a_wp_es'] },
  { id: 'a_wp_es', x: 14.0, y: 0, z: 14.0, zone: 'east', neighbors: ['a_wp_e_conn_s', 'a_wp_e_out_s', 'a_wp_se', 'a_wp_s_egate'] },

  { id: 'a_wp_sw', x: -22.5, y: 0, z: 19.5, zone: 'south', neighbors: ['a_wp_ws', 'a_wp_s_wgate'] },
  { id: 'a_wp_s_wgate', x: -9.5, y: 0, z: 19.5, zone: 'south', neighbors: ['a_wp_sw', 'a_wp_ws', 'a_wp_sm'] },
  { id: 'a_wp_sm', x: 0.0, y: 0, z: 19.5, zone: 'south', neighbors: ['a_wp_s_wgate', 'a_wp_s_egate', 'a_wp_mid_s'] },
  { id: 'a_wp_s_egate', x: 9.5, y: 0, z: 19.5, zone: 'south', neighbors: ['a_wp_sm', 'a_wp_es', 'a_wp_se'] },
  { id: 'a_wp_se', x: 22.5, y: 0, z: 19.5, zone: 'south', neighbors: ['a_wp_s_egate', 'a_wp_es'] },
];

// ============================================================================
// MAP 4: CITADEL BASTION (76m x 64m) — Competitive 5v5 Bomb Defusal
// ============================================================================
const CITADEL_BOXES: MapBox[] = [
  { id: 'c_wall_n', minX: -38, minY: 0, minZ: -32, maxX: 38, maxY: 6.5, maxZ: -31, material: 'concrete', penetrable: false, penetrationFactor: 0 },
  { id: 'c_wall_s', minX: -38, minY: 0, minZ: 31, maxX: 38, maxY: 6.5, maxZ: 32, material: 'concrete', penetrable: false, penetrationFactor: 0 },
  { id: 'c_wall_w', minX: -38, minY: 0, minZ: -31, maxX: -37, maxY: 6.5, maxZ: 31, material: 'concrete', penetrable: false, penetrationFactor: 0 },
  { id: 'c_wall_e', minX: 37, minY: 0, minZ: -31, maxX: 38, maxY: 6.5, maxZ: 31, material: 'concrete', penetrable: false, penetrationFactor: 0 },

  // Attacker Spawn South Baffles
  { id: 'c_atk_baffle_w', minX: -16, minY: 0, minZ: 19, maxX: -14.5, maxY: 4.2, maxZ: 26, material: 'brick', penetrable: false, penetrationFactor: 0 },
  { id: 'c_atk_baffle_e', minX: 14.5, minY: 0, minZ: 19, maxX: 16, maxY: 4.2, maxZ: 26, material: 'brick', penetrable: false, penetrationFactor: 0 },
  { id: 'c_atk_cover', minX: -2.5, minY: 0, minZ: 22.5, maxX: 2.5, maxY: 1.5, maxZ: 24.0, material: 'concrete', penetrable: false, penetrationFactor: 0 },

  // Defender Spawn North Pillars
  { id: 'c_def_pillar_w', minX: -14, minY: 0, minZ: -29, maxX: -12.5, maxY: 4.8, maxZ: -25, material: 'concrete', penetrable: false, penetrationFactor: 0 },
  { id: 'c_def_pillar_e', minX: 12.5, minY: 0, minZ: -29, maxX: 14, maxY: 4.8, maxZ: -25, material: 'concrete', penetrable: false, penetrationFactor: 0 },

  // West Lane Divider (X: -14..-12.5)
  { id: 'c_div_w_n', minX: -14, minY: 0, minZ: -20, maxX: -12.5, maxY: 5.0, maxZ: -9, material: 'concrete', penetrable: false, penetrationFactor: 0 },
  { id: 'c_div_w_m', minX: -14, minY: 0, minZ: -4, maxX: -12.5, maxY: 5.0, maxZ: 11, material: 'concrete', penetrable: false, penetrationFactor: 0 },

  // East Lane Divider (X: +12.5..+14)
  { id: 'c_div_e_n', minX: 12.5, minY: 0, minZ: -20, maxX: 14, maxY: 5.0, maxZ: -9, material: 'concrete', penetrable: false, penetrationFactor: 0 },
  { id: 'c_div_e_m', minX: 12.5, minY: 0, minZ: -4, maxX: 14, maxY: 5.0, maxZ: 10, material: 'concrete', penetrable: false, penetrationFactor: 0 },

  // BOMB SITE A (West Courtyard)
  { id: 'c_siteA_plat', minX: -28, minY: 0, minZ: -18, maxX: -20, maxY: 0.45, maxZ: -10, material: 'concrete', penetrable: false, penetrationFactor: 0 },
  { id: 'c_siteA_crate1', minX: -26.5, minY: 0.45, minZ: -16.5, maxX: -24.5, maxY: 2.35, maxZ: -14.5, material: 'wood', penetrable: true, penetrationFactor: 0.56 },
  { id: 'c_siteA_crate2', minX: -22.8, minY: 0.45, minZ: -13.0, maxX: -20.8, maxY: 1.85, maxZ: -11.2, material: 'wood', penetrable: true, penetrationFactor: 0.56 },
  { id: 'c_siteA_pitwall', minX: -31.5, minY: 0, minZ: -5.0, maxX: -29.5, maxY: 3.2, maxZ: 6.0, material: 'brick', penetrable: false, penetrationFactor: 0 },
  { id: 'c_siteA_longcover', minX: -35.0, minY: 0, minZ: 12.0, maxX: -32.8, maxY: 1.65, maxZ: 14.0, material: 'concrete', penetrable: false, penetrationFactor: 0 },
  { id: 'c_siteA_door', minX: -30.0, minY: 0, minZ: 14.2, maxX: -26.0, maxY: 3.2, maxZ: 14.8, material: 'wood', penetrable: true, penetrationFactor: 0.56 },
  { id: 'c_siteA_shortbox', minX: -18.0, minY: 0, minZ: -3.0, maxX: -16.2, maxY: 1.75, maxZ: -1.2, material: 'metal', penetrable: false, penetrationFactor: 0 },

  // BOMB SITE B (East Vault)
  { id: 'c_siteB_plat', minX: 20, minY: 0, minZ: -18, maxX: 28, maxY: 0.45, maxZ: -10, material: 'concrete', penetrable: false, penetrationFactor: 0 },
  { id: 'c_siteB_gen', minX: 21.2, minY: 0.45, minZ: -15.6, maxX: 23.6, maxY: 2.35, maxZ: -13.2, material: 'metal', penetrable: false, penetrationFactor: 0 },
  { id: 'c_siteB_crate', minX: 25.0, minY: 0.45, minZ: -13.0, maxX: 27.0, maxY: 1.95, maxZ: -11.0, material: 'wood', penetrable: true, penetrationFactor: 0.56 },
  { id: 'c_siteB_plaster', minX: 18.5, minY: 0, minZ: -4.5, maxX: 23.5, maxY: 2.9, maxZ: -3.9, material: 'plaster', penetrable: true, penetrationFactor: 0.44 },
  { id: 'c_siteB_choke_w', minX: 18.0, minY: 0, minZ: 4.0, maxX: 23.5, maxY: 4.4, maxZ: 5.5, material: 'brick', penetrable: false, penetrationFactor: 0 },
  { id: 'c_siteB_choke_e', minX: 28.0, minY: 0, minZ: 4.0, maxX: 37.0, maxY: 4.4, maxZ: 5.5, material: 'brick', penetrable: false, penetrationFactor: 0 },
  { id: 'c_siteB_tunbox', minX: 29.5, minY: 0, minZ: 13.0, maxX: 31.5, maxY: 1.65, maxZ: 15.0, material: 'wood', penetrable: true, penetrationFactor: 0.56 },

  // MID ARENA (Sniper Doors & Catwalk Connectors)
  { id: 'c_mid_doors_w', minX: -6.5, minY: 0, minZ: 13.5, maxX: -1.2, maxY: 3.2, maxZ: 14.1, material: 'wood', penetrable: true, penetrationFactor: 0.58 },
  { id: 'c_mid_doors_e', minX: 1.2, minY: 0, minZ: 13.5, maxX: 6.5, maxY: 3.2, maxZ: 14.1, material: 'wood', penetrable: true, penetrationFactor: 0.58 },
  { id: 'c_mid_box_l', minX: -7.5, minY: 0, minZ: 1.0, maxX: -5.2, maxY: 1.8, maxZ: 3.2, material: 'concrete', penetrable: false, penetrationFactor: 0 },
  { id: 'c_mid_box_r', minX: 5.2, minY: 0, minZ: -2.5, maxX: 7.5, maxY: 1.8, maxZ: -0.3, material: 'concrete', penetrable: false, penetrationFactor: 0 },
  { id: 'c_mid_pillar', minX: -2.0, minY: 0, minZ: -9.0, maxX: 2.0, maxY: 3.6, maxZ: -6.5, material: 'brick', penetrable: false, penetrationFactor: 0 },
  { id: 'c_mid_window_w', minX: -9.0, minY: 0, minZ: -18.5, maxX: -3.5, maxY: 1.25, maxZ: -17.5, material: 'concrete', penetrable: false, penetrationFactor: 0 },
  { id: 'c_mid_window_e', minX: 3.5, minY: 0, minZ: -18.5, maxX: 9.0, maxY: 1.25, maxZ: -17.5, material: 'concrete', penetrable: false, penetrationFactor: 0 },
];

const CITADEL_SPAWNS: SpawnPoint[] = [
  // Attackers (South)
  { id: 'c_atk_1', x: -6.0, y: 0, z: 28.5, yaw: 0, zone: 'Attacker Spawn', team: 'attackers' },
  { id: 'c_atk_2', x: -3.0, y: 0, z: 28.5, yaw: 0, zone: 'Attacker Spawn', team: 'attackers' },
  { id: 'c_atk_3', x: 0.0, y: 0, z: 28.5, yaw: 0, zone: 'Attacker Spawn', team: 'attackers' },
  { id: 'c_atk_4', x: 3.0, y: 0, z: 28.5, yaw: 0, zone: 'Attacker Spawn', team: 'attackers' },
  { id: 'c_atk_5', x: 6.0, y: 0, z: 28.5, yaw: 0, zone: 'Attacker Spawn', team: 'attackers' },
  // Defenders (North)
  { id: 'c_def_1', x: -6.0, y: 0, z: -28.5, yaw: Math.PI, zone: 'Defender Spawn', team: 'defenders' },
  { id: 'c_def_2', x: -3.0, y: 0, z: -28.5, yaw: Math.PI, zone: 'Defender Spawn', team: 'defenders' },
  { id: 'c_def_3', x: 0.0, y: 0, z: -28.5, yaw: Math.PI, zone: 'Defender Spawn', team: 'defenders' },
  { id: 'c_def_4', x: 3.0, y: 0, z: -28.5, yaw: Math.PI, zone: 'Defender Spawn', team: 'defenders' },
  { id: 'c_def_5', x: 6.0, y: 0, z: -28.5, yaw: Math.PI, zone: 'Defender Spawn', team: 'defenders' },
];

const CITADEL_WAYPOINTS: WaypointNode[] = [
  // Attacker Spawn & Approach
  { id: 'cw_atk_mid', x: 0.0, y: 0, z: 26.5, zone: 'south', neighbors: ['cw_atk_w', 'cw_atk_e', 'cw_mid_s'] },
  { id: 'cw_atk_w', x: -10.5, y: 0, z: 26.0, zone: 'south', neighbors: ['cw_atk_mid', 'cw_a_lobby'] },
  { id: 'cw_atk_e', x: 10.5, y: 0, z: 26.0, zone: 'south', neighbors: ['cw_atk_mid', 'cw_b_lobby'] },

  // A Lane & Site A
  { id: 'cw_a_lobby', x: -20.5, y: 0, z: 22.0, zone: 'west', neighbors: ['cw_atk_w', 'cw_a_long_s', 'cw_a_conn'] },
  { id: 'cw_a_conn', x: -17.5, y: 0, z: 14.5, zone: 'west', neighbors: ['cw_a_lobby', 'cw_mid_doors_w', 'cw_a_pit'] },
  { id: 'cw_a_long_s', x: -34.0, y: 0, z: 19.0, zone: 'west', neighbors: ['cw_a_lobby', 'cw_a_long_m'] },
  { id: 'cw_a_long_m', x: -34.5, y: 0, z: 2.0, zone: 'west', neighbors: ['cw_a_long_s', 'cw_a_long_n'] },
  { id: 'cw_a_long_n', x: -33.5, y: 0, z: -12.0, zone: 'siteA', neighbors: ['cw_a_long_m', 'cw_site_a_w'] },
  { id: 'cw_a_pit', x: -24.5, y: 0, z: 2.0, zone: 'west', neighbors: ['cw_a_conn', 'cw_a_short_w', 'cw_site_a_s'] },
  { id: 'cw_a_short_w', x: -20.0, y: 0, z: -6.0, zone: 'siteA', neighbors: ['cw_a_pit', 'cw_a_short_gate', 'cw_site_a_e'] },
  { id: 'cw_a_short_gate', x: -13.0, y: 0, z: -6.5, zone: 'mid', neighbors: ['cw_a_short_w', 'cw_mid_n'] },
  { id: 'cw_site_a_s', x: -24.0, y: 0.45, z: -11.0, zone: 'siteA', neighbors: ['cw_a_pit', 'cw_site_a_center', 'cw_site_a_e'] },
  { id: 'cw_site_a_w', x: -27.2, y: 0.45, z: -12.5, zone: 'siteA', neighbors: ['cw_a_long_n', 'cw_site_a_center'] },
  { id: 'cw_site_a_center', x: -24.0, y: 0.45, z: -14.0, zone: 'siteA', neighbors: ['cw_site_a_s', 'cw_site_a_w', 'cw_site_a_e', 'cw_site_a_n'] },
  { id: 'cw_site_a_e', x: -20.8, y: 0.45, z: -15.5, zone: 'siteA', neighbors: ['cw_site_a_s', 'cw_site_a_center', 'cw_a_short_w', 'cw_site_a_n'] },
  { id: 'cw_site_a_n', x: -22.5, y: 0, z: -22.5, zone: 'siteA', neighbors: ['cw_site_a_center', 'cw_site_a_e', 'cw_def_w_rot'] },

  // Mid Lane
  { id: 'cw_mid_s', x: 0.0, y: 0, z: 18.0, zone: 'mid', neighbors: ['cw_atk_mid', 'cw_mid_doors_w', 'cw_mid_doors_e', 'cw_mid_center'] },
  { id: 'cw_mid_doors_w', x: -8.5, y: 0, z: 14.5, zone: 'mid', neighbors: ['cw_mid_s', 'cw_a_conn', 'cw_mid_center'] },
  { id: 'cw_mid_doors_e', x: 8.5, y: 0, z: 14.5, zone: 'mid', neighbors: ['cw_mid_s', 'cw_b_conn', 'cw_mid_center'] },
  { id: 'cw_mid_center', x: 0.0, y: 0, z: 2.0, zone: 'mid', neighbors: ['cw_mid_s', 'cw_mid_doors_w', 'cw_mid_doors_e', 'cw_mid_n'] },
  { id: 'cw_mid_n', x: 0.0, y: 0, z: -12.5, zone: 'mid', neighbors: ['cw_mid_center', 'cw_a_short_gate', 'cw_b_short_gate', 'cw_def_mid'] },

  // B Lane & Site B
  { id: 'cw_b_lobby', x: 20.5, y: 0, z: 22.0, zone: 'east', neighbors: ['cw_atk_e', 'cw_b_tun_s', 'cw_b_conn'] },
  { id: 'cw_b_conn', x: 17.5, y: 0, z: 14.0, zone: 'east', neighbors: ['cw_b_lobby', 'cw_mid_doors_e', 'cw_b_choke'] },
  { id: 'cw_b_tun_s', x: 33.0, y: 0, z: 18.0, zone: 'east', neighbors: ['cw_b_lobby', 'cw_b_choke'] },
  { id: 'cw_b_choke', x: 25.8, y: 0, z: 4.8, zone: 'east', neighbors: ['cw_b_conn', 'cw_b_tun_s', 'cw_b_entry'] },
  { id: 'cw_b_entry', x: 25.8, y: 0, z: -2.0, zone: 'siteB', neighbors: ['cw_b_choke', 'cw_b_short_w', 'cw_site_b_s'] },
  { id: 'cw_b_short_w', x: 16.5, y: 0, z: -6.5, zone: 'siteB', neighbors: ['cw_b_entry', 'cw_b_short_gate', 'cw_site_b_w'] },
  { id: 'cw_b_short_gate', x: 13.0, y: 0, z: -6.5, zone: 'mid', neighbors: ['cw_b_short_w', 'cw_mid_n'] },
  { id: 'cw_site_b_s', x: 24.5, y: 0.45, z: -10.8, zone: 'siteB', neighbors: ['cw_b_entry', 'cw_site_b_center'] },
  { id: 'cw_site_b_w', x: 20.8, y: 0.45, z: -12.0, zone: 'siteB', neighbors: ['cw_b_short_w', 'cw_site_b_center'] },
  { id: 'cw_site_b_center', x: 24.2, y: 0.45, z: -14.2, zone: 'siteB', neighbors: ['cw_site_b_s', 'cw_site_b_w', 'cw_site_b_n'] },
  { id: 'cw_site_b_n', x: 23.0, y: 0, z: -22.5, zone: 'siteB', neighbors: ['cw_site_b_center', 'cw_def_e_rot'] },

  // Defender Spawn & Fast Rotates
  { id: 'cw_def_w_rot', x: -13.0, y: 0, z: -23.0, zone: 'north', neighbors: ['cw_site_a_n', 'cw_def_mid'] },
  { id: 'cw_def_mid', x: 0.0, y: 0, z: -24.5, zone: 'north', neighbors: ['cw_def_w_rot', 'cw_def_e_rot', 'cw_mid_n'] },
  { id: 'cw_def_e_rot', x: 13.0, y: 0, z: -23.0, zone: 'north', neighbors: ['cw_def_mid', 'cw_site_b_n'] },
];

// ============================================================================
// MAP 5: NIGHTPORT TERMINAL (78m x 56m) — Nocturnal West-to-East Harbor Defusal
// ============================================================================
const NIGHTPORT_BOXES: MapBox[] = [
  // Harbor Seawall Perimeter
  { id: 'n_wall_n', minX: -39, minY: 0, minZ: -28, maxX: 39, maxY: 6.5, maxZ: -27, material: 'metal', penetrable: false, penetrationFactor: 0 },
  { id: 'n_wall_s', minX: -39, minY: 0, minZ: 27, maxX: 39, maxY: 6.5, maxZ: 28, material: 'metal', penetrable: false, penetrationFactor: 0 },
  { id: 'n_wall_w', minX: -39, minY: 0, minZ: -27, maxX: -38, maxY: 6.5, maxZ: 27, material: 'concrete', penetrable: false, penetrationFactor: 0 },
  { id: 'n_wall_e', minX: 38, minY: 0, minZ: -27, maxX: 39, maxY: 6.5, maxZ: 27, material: 'concrete', penetrable: false, penetrationFactor: 0 },

  // West Attacker Pier Cover & Exit Dividers
  { id: 'n_atk_truck', minX: -29.0, minY: 0, minZ: -3.5, maxX: -26.0, maxY: 2.3, maxZ: 3.5, material: 'metal', penetrable: false, penetrationFactor: 0 },
  { id: 'n_atk_crate_n', minX: -31.0, minY: 0, minZ: -18.0, maxX: -28.8, maxY: 1.65, maxZ: -15.8, material: 'wood', penetrable: true, penetrationFactor: 0.56 },
  { id: 'n_atk_crate_s', minX: -31.0, minY: 0, minZ: 15.8, maxX: -28.8, maxY: 1.65, maxZ: 18.0, material: 'wood', penetrable: true, penetrationFactor: 0.56 },
  { id: 'n_atk_wall_n', minX: -24.0, minY: 0, minZ: -12.0, maxX: -22.5, maxY: 4.4, maxZ: -5.5, material: 'brick', penetrable: false, penetrationFactor: 0 },
  { id: 'n_atk_wall_s', minX: -24.0, minY: 0, minZ: 5.5, maxX: -22.5, maxY: 4.4, maxZ: 12.0, material: 'brick', penetrable: false, penetrationFactor: 0 },

  // East Defender Terminal Exit Pillars
  { id: 'n_def_pillar_n', minX: 25.0, minY: 0, minZ: -8.0, maxX: 27.0, maxY: 4.6, maxZ: -5.5, material: 'concrete', penetrable: false, penetrationFactor: 0 },
  { id: 'n_def_pillar_s', minX: 25.0, minY: 0, minZ: 5.5, maxX: 27.0, maxY: 4.6, maxZ: 8.0, material: 'concrete', penetrable: false, penetrationFactor: 0 },
  { id: 'n_def_box_m', minX: 29.0, minY: 0, minZ: -1.5, maxX: 31.0, maxY: 1.75, maxZ: 1.5, material: 'metal', penetrable: false, penetrationFactor: 0 },

  // North Zone: A-Main Choke & Elevated Helipad Deck (Site A: y=0.90)
  { id: 'n_a_choke_n', minX: -12.0, minY: 0, minZ: -27.0, maxX: -10.2, maxY: 4.5, maxZ: -18.5, material: 'brick', penetrable: false, penetrationFactor: 0 },
  { id: 'n_a_plaster', minX: -16.5, minY: 0, minZ: -14.5, maxX: -11.5, maxY: 2.9, maxZ: -13.9, material: 'plaster', penetrable: true, penetrationFactor: 0.44 },
  { id: 'n_a_wood_box', minX: -6.5, minY: 0, minZ: -22.5, maxX: -4.2, maxY: 1.65, maxZ: -20.2, material: 'wood', penetrable: true, penetrationFactor: 0.56 },
  { id: 'n_a_mid_wall', minX: -19.5, minY: 0, minZ: -7.0, maxX: -11.5, maxY: 4.4, maxZ: -5.5, material: 'concrete', penetrable: false, penetrationFactor: 0 },

  // Site A Helipad Deck (0.90m high) + 3 smooth 0.45m step ramps
  { id: 'n_siteA_deck', minX: 4.0, minY: 0, minZ: -20.0, maxX: 18.0, maxY: 0.90, maxZ: -8.0, material: 'concrete', penetrable: false, penetrationFactor: 0 },
  { id: 'n_siteA_ramp_w', minX: 0.0, minY: 0, minZ: -18.0, maxX: 4.0, maxY: 0.45, maxZ: -10.0, material: 'metal', penetrable: false, penetrationFactor: 0 },
  { id: 'n_siteA_ramp_e', minX: 18.0, minY: 0, minZ: -18.0, maxX: 22.0, maxY: 0.45, maxZ: -10.0, material: 'metal', penetrable: false, penetrationFactor: 0 },
  { id: 'n_siteA_ramp_s', minX: 8.0, minY: 0, minZ: -8.0, maxX: 14.0, maxY: 0.45, maxZ: -5.0, material: 'metal', penetrable: false, penetrationFactor: 0 },
  { id: 'n_siteA_crate', minX: 7.2, minY: 0.90, minZ: -16.8, maxX: 9.4, maxY: 2.75, maxZ: -14.6, material: 'wood', penetrable: true, penetrationFactor: 0.56 },
  { id: 'n_siteA_gen', minX: 13.0, minY: 0.90, minZ: -13.0, maxX: 15.2, maxY: 2.80, maxZ: -10.6, material: 'metal', penetrable: false, penetrationFactor: 0 },

  // Mid Cargo Yard & Crane Overlook
  { id: 'n_mid_plat', minX: -8.0, minY: 0, minZ: -2.5, maxX: 2.0, maxY: 0.45, maxZ: 2.5, material: 'metal', penetrable: false, penetrationFactor: 0 },
  { id: 'n_mid_crane', minX: -4.2, minY: 0.45, minZ: -1.2, maxX: -1.8, maxY: 5.2, maxZ: 1.2, material: 'metal', penetrable: false, penetrationFactor: 0 },
  { id: 'n_mid_box_w', minX: -16.0, minY: 0, minZ: 0.5, maxX: -12.0, maxY: 2.4, maxZ: 3.2, material: 'metal', penetrable: false, penetrationFactor: 0 },
  { id: 'n_mid_bunker_e', minX: 6.5, minY: 0, minZ: -2.2, maxX: 10.5, maxY: 2.5, maxZ: 1.5, material: 'concrete', penetrable: false, penetrationFactor: 0 },
  { id: 'n_mid_door_s', minX: 1.5, minY: 0, minZ: 2.6, maxX: 2.1, maxY: 3.0, maxZ: 6.6, material: 'wood', penetrable: true, penetrationFactor: 0.58 },

  // South Zone: Shipping Container Maze & Drydock (Site B: y=0)
  { id: 'n_b_plaster_w', minX: -18.5, minY: 0, minZ: 6.8, maxX: -17.9, maxY: 2.9, maxZ: 11.2, material: 'plaster', penetrable: true, penetrationFactor: 0.44 },
  { id: 'n_b_cont_nw', minX: -12.0, minY: 0, minZ: 9.8, maxX: -5.0, maxY: 2.6, maxZ: 12.6, material: 'metal', penetrable: false, penetrationFactor: 0 },
  { id: 'n_b_cont_sw', minX: -10.0, minY: 0, minZ: 19.2, maxX: -3.0, maxY: 2.6, maxZ: 22.0, material: 'metal', penetrable: false, penetrationFactor: 0 },
  { id: 'n_b_wood_door', minX: -2.5, minY: 0, minZ: 13.8, maxX: -1.9, maxY: 2.9, maxZ: 17.8, material: 'wood', penetrable: true, penetrationFactor: 0.58 },
  { id: 'n_siteB_cont_n', minX: 5.0, minY: 0, minZ: 8.5, maxX: 12.5, maxY: 2.7, maxZ: 11.0, material: 'metal', penetrable: false, penetrationFactor: 0 },
  { id: 'n_siteB_crate', minX: 6.5, minY: 0, minZ: 15.0, maxX: 8.8, maxY: 1.80, maxZ: 17.3, material: 'wood', penetrable: true, penetrationFactor: 0.56 },
  { id: 'n_siteB_gen', minX: 14.5, minY: 0, minZ: 16.0, maxX: 16.8, maxY: 2.3, maxZ: 18.5, material: 'metal', penetrable: false, penetrationFactor: 0 },
  { id: 'n_siteB_plaster_s', minX: 8.0, minY: 0, minZ: 22.6, maxX: 15.0, maxY: 2.9, maxZ: 23.2, material: 'plaster', penetrable: true, penetrationFactor: 0.44 },
  { id: 'n_siteB_choke_e', minX: 20.5, minY: 0, minZ: 11.2, maxX: 22.8, maxY: 3.6, maxZ: 16.8, material: 'brick', penetrable: false, penetrationFactor: 0 },
];

const NIGHTPORT_SPAWNS: SpawnPoint[] = [
  // Attackers (West Dockyard facing East)
  { id: 'np_atk_1', x: -34.5, y: 0, z: -10.0, yaw: -Math.PI * 0.5, zone: 'West Pier', team: 'attackers' },
  { id: 'np_atk_2', x: -34.5, y: 0, z: -5.0, yaw: -Math.PI * 0.5, zone: 'West Pier', team: 'attackers' },
  { id: 'np_atk_3', x: -34.5, y: 0, z: 0.0, yaw: -Math.PI * 0.5, zone: 'West Pier', team: 'attackers' },
  { id: 'np_atk_4', x: -34.5, y: 0, z: 5.0, yaw: -Math.PI * 0.5, zone: 'West Pier', team: 'attackers' },
  { id: 'np_atk_5', x: -34.5, y: 0, z: 10.0, yaw: -Math.PI * 0.5, zone: 'West Pier', team: 'attackers' },
  // Defenders (East Command Terminal facing West)
  { id: 'np_def_1', x: 34.5, y: 0, z: -10.0, yaw: Math.PI * 0.5, zone: 'East Terminal', team: 'defenders' },
  { id: 'np_def_2', x: 34.5, y: 0, z: -5.0, yaw: Math.PI * 0.5, zone: 'East Terminal', team: 'defenders' },
  { id: 'np_def_3', x: 34.5, y: 0, z: 0.0, yaw: Math.PI * 0.5, zone: 'East Terminal', team: 'defenders' },
  { id: 'np_def_4', x: 34.5, y: 0, z: 5.0, yaw: Math.PI * 0.5, zone: 'East Terminal', team: 'defenders' },
  { id: 'np_def_5', x: 34.5, y: 0, z: 10.0, yaw: Math.PI * 0.5, zone: 'East Terminal', team: 'defenders' },
];

const NIGHTPORT_WAYPOINTS: WaypointNode[] = [
  // West Pier (Attacker side)
  { id: 'nw_atk_c', x: -32.0, y: 0, z: 0.0, zone: 'west', neighbors: ['nw_atk_n', 'nw_atk_s'] },
  { id: 'nw_atk_n', x: -32.0, y: 0, z: -10.0, zone: 'west', neighbors: ['nw_atk_c', 'nw_a_outer', 'nw_mid_w_in'] },
  { id: 'nw_atk_s', x: -32.0, y: 0, z: 10.0, zone: 'west', neighbors: ['nw_atk_c', 'nw_b_outer', 'nw_mid_w_in'] },

  // North A-Lane & Helipad Site A
  { id: 'nw_a_outer', x: -24.0, y: 0, z: -17.0, zone: 'north', neighbors: ['nw_atk_n', 'nw_a_main', 'nw_a_flank'] },
  { id: 'nw_a_flank', x: -16.0, y: 0, z: -22.5, zone: 'north', neighbors: ['nw_a_outer', 'nw_a_main'] },
  { id: 'nw_a_main', x: -9.5, y: 0, z: -13.0, zone: 'siteA', neighbors: ['nw_a_outer', 'nw_a_flank', 'nw_a_ramp_w', 'nw_mid_nw'] },
  { id: 'nw_a_ramp_w', x: 2.0, y: 0.45, z: -14.0, zone: 'siteA', neighbors: ['nw_a_main', 'nw_site_a_w', 'nw_a_ramp_s'] },
  { id: 'nw_a_ramp_s', x: 11.0, y: 0.45, z: -6.5, zone: 'siteA', neighbors: ['nw_a_ramp_w', 'nw_mid_e', 'nw_site_a_center'] },
  { id: 'nw_site_a_w', x: 5.5, y: 0.90, z: -14.0, zone: 'siteA', neighbors: ['nw_a_ramp_w', 'nw_site_a_center'] },
  { id: 'nw_site_a_center', x: 11.0, y: 0.90, z: -14.0, zone: 'siteA', neighbors: ['nw_site_a_w', 'nw_a_ramp_s', 'nw_site_a_e'] },
  { id: 'nw_site_a_e', x: 16.5, y: 0.90, z: -14.0, zone: 'siteA', neighbors: ['nw_site_a_center', 'nw_a_ramp_e'] },
  { id: 'nw_a_ramp_e', x: 23.0, y: 0, z: -14.0, zone: 'siteA', neighbors: ['nw_site_a_e', 'nw_def_n'] },

  // Mid Harbor Courtyard
  { id: 'nw_mid_w_in', x: -19.5, y: 0, z: 0.0, zone: 'mid', neighbors: ['nw_atk_n', 'nw_atk_s', 'nw_mid_nw', 'nw_mid_sw'] },
  { id: 'nw_mid_nw', x: -9.5, y: 0, z: -3.5, zone: 'mid', neighbors: ['nw_mid_w_in', 'nw_a_main', 'nw_mid_ne'] },
  { id: 'nw_mid_sw', x: -9.5, y: 0, z: 4.8, zone: 'mid', neighbors: ['nw_mid_w_in', 'nw_mid_se', 'nw_b_main'] },
  { id: 'nw_mid_ne', x: 3.8, y: 0, z: -3.5, zone: 'mid', neighbors: ['nw_mid_nw', 'nw_mid_e', 'nw_a_ramp_w'] },
  { id: 'nw_mid_se', x: 3.8, y: 0, z: 4.5, zone: 'mid', neighbors: ['nw_mid_sw', 'nw_mid_e', 'nw_b_mid_conn'] },
  { id: 'nw_mid_e', x: 14.5, y: 0, z: 0.0, zone: 'mid', neighbors: ['nw_mid_ne', 'nw_mid_se', 'nw_a_ramp_s', 'nw_def_c'] },

  // South B-Lane & Shipping Container Site B
  { id: 'nw_b_outer', x: -24.0, y: 0, z: 16.5, zone: 'south', neighbors: ['nw_atk_s', 'nw_b_main', 'nw_b_low'] },
  { id: 'nw_b_low', x: -15.0, y: 0, z: 24.0, zone: 'south', neighbors: ['nw_b_outer', 'nw_b_main', 'nw_site_b_w'] },
  { id: 'nw_b_main', x: -8.5, y: 0, z: 15.8, zone: 'siteB', neighbors: ['nw_b_outer', 'nw_b_low', 'nw_mid_sw', 'nw_site_b_w'] },
  { id: 'nw_b_mid_conn', x: 2.5, y: 0, z: 10.0, zone: 'siteB', neighbors: ['nw_mid_se', 'nw_site_b_w', 'nw_b_east_up'] },
  { id: 'nw_site_b_w', x: 3.0, y: 0, z: 16.5, zone: 'siteB', neighbors: ['nw_b_main', 'nw_b_low', 'nw_b_mid_conn', 'nw_site_b_center'] },
  { id: 'nw_site_b_center', x: 11.2, y: 0, z: 16.5, zone: 'siteB', neighbors: ['nw_site_b_w', 'nw_site_b_e', 'nw_b_east_up'] },
  { id: 'nw_site_b_e', x: 18.0, y: 0, z: 20.5, zone: 'siteB', neighbors: ['nw_site_b_center', 'nw_b_east_low'] },
  { id: 'nw_b_east_up', x: 17.5, y: 0, z: 9.0, zone: 'siteB', neighbors: ['nw_b_mid_conn', 'nw_site_b_center', 'nw_def_s'] },
  { id: 'nw_b_east_low', x: 24.5, y: 0, z: 20.5, zone: 'siteB', neighbors: ['nw_site_b_e', 'nw_def_s'] },

  // East Terminal (Defender side)
  { id: 'nw_def_n', x: 29.0, y: 0, z: -12.0, zone: 'east', neighbors: ['nw_a_ramp_e', 'nw_def_c'] },
  { id: 'nw_def_c', x: 26.5, y: 0, z: 0.0, zone: 'east', neighbors: ['nw_def_n', 'nw_def_s', 'nw_mid_e'] },
  { id: 'nw_def_s', x: 29.0, y: 0, z: 12.0, zone: 'east', neighbors: ['nw_def_c', 'nw_b_east_up', 'nw_b_east_low'] },
];

export const MAPS: Record<MapId, MapDefinition> = {
  compound: {
    id: 'compound',
    name: 'Compound Zero',
    subtitle: 'Desert-Industrial 3-Lane Courtyard · Balanced Sightlines',
    mode: 'deathmatch',
    halfX: 28,
    halfZ: 22,
    theme: {
      skyHex: 0x9fb4c7,
      fogDensity: 0.011,
      sunColor: 0xfff1d6,
      sunIntensity: 1.55,
      hemiSky: 0xcbe2f8,
      hemiGround: 0x3b3832,
      hemiIntensity: 0.68,
      floorHex: '#2d333b',
      outerGroundHex: 0x3b3832,
      laneMarkerHex: 0xd97706,
      horizonTowerHex: 0x262d38,
    },
    boxes: COMPOUND_BOXES,
    spawns: COMPOUND_SPAWNS,
    waypoints: COMPOUND_WAYPOINTS,
  },
  foundry: {
    id: 'foundry',
    name: 'Foundry Nine',
    subtitle: 'Smelting Facility · Elevated Mid Deck & Tight Gantries',
    mode: 'deathmatch',
    halfX: 29,
    halfZ: 23,
    theme: {
      skyHex: 0x4b3b37,
      fogDensity: 0.014,
      sunColor: 0xffb36b,
      sunIntensity: 1.6,
      hemiSky: 0xd99b72,
      hemiGround: 0x231c1a,
      hemiIntensity: 0.62,
      floorHex: '#262426',
      outerGroundHex: 0x292320,
      laneMarkerHex: 0xf97316,
      horizonTowerHex: 0x1e191b,
    },
    boxes: FOUNDRY_BOXES,
    spawns: FOUNDRY_SPAWNS,
    waypoints: FOUNDRY_WAYPOINTS,
  },
  frostline: {
    id: 'frostline',
    name: 'Frostline Outpost',
    subtitle: 'Alpine Research Station · Open Mid Sniper Bridge & Labs',
    mode: 'deathmatch',
    halfX: 27,
    halfZ: 23,
    theme: {
      skyHex: 0xc8dff0,
      fogDensity: 0.012,
      sunColor: 0xf4f9ff,
      sunIntensity: 1.45,
      hemiSky: 0xe6f2ff,
      hemiGround: 0x64748b,
      hemiIntensity: 0.78,
      floorHex: '#465261',
      outerGroundHex: 0xcbd5e1,
      laneMarkerHex: 0x0ea5e9,
      horizonTowerHex: 0x475569,
    },
    boxes: FROSTLINE_BOXES,
    spawns: FROSTLINE_SPAWNS,
    waypoints: FROSTLINE_WAYPOINTS,
  },
  citadel: {
    id: 'citadel',
    name: 'Citadel Bastion',
    subtitle: 'Competitive 5v5 Bomb Defusal · Sites A & B + Mid Doors',
    mode: 'defusal',
    halfX: 38,
    halfZ: 32,
    theme: {
      skyHex: 0xd2c4ab,
      fogDensity: 0.0085,
      sunColor: 0xffe8c2,
      sunIntensity: 1.7,
      hemiSky: 0xfaebd7,
      hemiGround: 0x574c3c,
      hemiIntensity: 0.72,
      floorHex: '#4c463c',
      outerGroundHex: 0x6e5f4b,
      laneMarkerHex: 0xef4444,
      horizonTowerHex: 0x3b352c,
    },
    boxes: CITADEL_BOXES,
    spawns: CITADEL_SPAWNS,
    waypoints: CITADEL_WAYPOINTS,
    bombSites: [
      { id: 'A', name: 'Bomb Site A (West Courtyard)', x: -24.0, y: 0.45, z: -14.0, radius: 4.8 },
      { id: 'B', name: 'Bomb Site B (East Vault)', x: 24.0, y: 0.45, z: -14.0, radius: 4.8 },
    ],
    callouts: [
      { name: 'Attacker Spawn', minX: -14, maxX: 14, minZ: 20, maxZ: 31 },
      { name: 'Defender Spawn', minX: -14, maxX: 14, minZ: -31, maxZ: -20 },
      { name: 'Bomb Site A', minX: -32, maxX: -16, minZ: -22, maxZ: -7 },
      { name: 'Bomb Site B', minX: 16, maxX: 32, minZ: -22, maxZ: -7 },
      { name: 'A Long', minX: -37, maxX: -30, minZ: -7, maxZ: 22 },
      { name: 'A Short', minX: -22, maxX: -13, minZ: -10, maxZ: 4 },
      { name: 'B Tunnels', minX: 16, maxX: 37, minZ: -6, maxZ: 22 },
      { name: 'Mid Doors', minX: -12.5, maxX: 12.5, minZ: -19, maxZ: 19 },
    ],
  },
  nightport: {
    id: 'nightport',
    name: 'Nightport Terminal',
    subtitle: 'Midnight Cyber-Harbor · West-East Attack, Elevated Helipad A & Container Yard B',
    mode: 'defusal',
    halfX: 39,
    halfZ: 28,
    theme: {
      skyHex: 0x0b1324,
      fogDensity: 0.008,
      sunColor: 0x9ec5ff,
      sunIntensity: 1.5,
      hemiSky: 0x3b82f6,
      hemiGround: 0x162032,
      hemiIntensity: 0.85,
      floorHex: '#182130',
      outerGroundHex: 0x09111e,
      laneMarkerHex: 0x22d3ee,
      horizonTowerHex: 0x10192b,
    },
    boxes: NIGHTPORT_BOXES,
    spawns: NIGHTPORT_SPAWNS,
    waypoints: NIGHTPORT_WAYPOINTS,
    bombSites: [
      { id: 'A', name: 'Bomb Site A (Helipad Deck)', x: 11.0, y: 0.9, z: -14.0, radius: 5.0 },
      { id: 'B', name: 'Bomb Site B (Container Drydock)', x: 11.2, y: 0.0, z: 16.5, radius: 5.0 },
    ],
    callouts: [
      { name: 'West Pier (Attackers)', minX: -38, maxX: -24, minZ: -27, maxZ: 27 },
      { name: 'East Terminal (Defenders)', minX: 24, maxX: 38, minZ: -27, maxZ: 27 },
      { name: 'Helipad (Site A)', minX: 1, maxX: 22, minZ: -25, maxZ: -6 },
      { name: 'Drydock (Site B)', minX: 2, maxX: 23, minZ: 8, maxZ: 27 },
      { name: 'A-Main Docks', minX: -24, maxX: 1, minZ: -27, maxZ: -6 },
      { name: 'Container Maze (B)', minX: -24, maxX: 2, minZ: 7, maxZ: 27 },
      { name: 'Mid Crane Yard', minX: -24, maxX: 24, minZ: -6, maxZ: 7 },
    ],
  },
};

export const DM_MAP_LIST: MapDefinition[] = [
  MAPS.compound,
  MAPS.foundry,
  MAPS.frostline,
];

export const DEFUSAL_MAP_LIST: MapDefinition[] = [MAPS.citadel, MAPS.nightport];

export const MAP_LIST: MapDefinition[] = DM_MAP_LIST;

export function getMapById(id?: string): MapDefinition {
  if (
    id === 'foundry' ||
    id === 'frostline' ||
    id === 'compound' ||
    id === 'citadel' ||
    id === 'nightport'
  ) {
    return MAPS[id];
  }
  return MAPS.compound;
}

// Legacy exports kept for backwards compatibility
export const ARENA_HALF_X = MAPS.compound.halfX;
export const ARENA_HALF_Z = MAPS.compound.halfZ;
export const MAP_BOXES = MAPS.compound.boxes;
export const SPAWN_POINTS = MAPS.compound.spawns;
export const WAYPOINTS = MAPS.compound.waypoints;
