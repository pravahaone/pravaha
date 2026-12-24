import * as migration_20261225_060109_initial from './20261225_060109_initial';

export const migrations = [
  {
    up: migration_20261225_060109_initial.up,
    down: migration_20261225_060109_initial.down,
    name: '20261225_060109_initial'
  },
];
