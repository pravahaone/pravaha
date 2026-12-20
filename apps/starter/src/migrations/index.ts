import * as migration_20261220_102017_initial from './20261220_102017_initial';

export const migrations = [
  {
    up: migration_20261220_102017_initial.up,
    down: migration_20261220_102017_initial.down,
    name: '20261220_102017_initial'
  },
];
