import * as migration_20261212_071030_initial from './20261212_071030_initial';

export const migrations = [
  {
    up: migration_20261212_071030_initial.up,
    down: migration_20261212_071030_initial.down,
    name: '20261212_071030_initial'
  },
];
