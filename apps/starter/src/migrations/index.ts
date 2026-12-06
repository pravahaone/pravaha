import * as migration_20261206_181000_initial from './20261206_181000_initial';

export const migrations = [
  {
    up: migration_20261206_181000_initial.up,
    down: migration_20261206_181000_initial.down,
    name: '20261206_181000_initial'
  },
];
