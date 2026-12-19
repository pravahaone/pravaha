import * as migration_20261219_023653_initial from './20261219_023653_initial';

export const migrations = [
  {
    up: migration_20261219_023653_initial.up,
    down: migration_20261219_023653_initial.down,
    name: '20261219_023653_initial'
  },
];
