import * as migration_20261213_001349_initial from './20261213_001349_initial';

export const migrations = [
  {
    up: migration_20261213_001349_initial.up,
    down: migration_20261213_001349_initial.down,
    name: '20261213_001349_initial'
  },
];
