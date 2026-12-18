import * as migration_20261218_090831_initial from './20261218_090831_initial';

export const migrations = [
  {
    up: migration_20261218_090831_initial.up,
    down: migration_20261218_090831_initial.down,
    name: '20261218_090831_initial'
  },
];
