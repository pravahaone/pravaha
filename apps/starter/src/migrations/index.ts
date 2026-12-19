import * as migration_20261219_103929_initial from './20261219_103929_initial';

export const migrations = [
  {
    up: migration_20261219_103929_initial.up,
    down: migration_20261219_103929_initial.down,
    name: '20261219_103929_initial'
  },
];
