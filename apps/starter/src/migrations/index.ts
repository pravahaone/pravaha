import * as migration_20261118_224500_initial from './20261118_224500_initial';

export const migrations = [
  {
    up: migration_20261118_224500_initial.up,
    down: migration_20261118_224500_initial.down,
    name: '20261118_224500_initial'
  },
];
