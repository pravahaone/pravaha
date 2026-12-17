import * as migration_20261217_213635_initial from './20261217_213635_initial';

export const migrations = [
  {
    up: migration_20261217_213635_initial.up,
    down: migration_20261217_213635_initial.down,
    name: '20261217_213635_initial'
  },
];
