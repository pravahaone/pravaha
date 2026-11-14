import * as migration_20261115_202000_initial from './20261115_202000_initial';

export const migrations = [
  {
    up: migration_20261115_202000_initial.up,
    down: migration_20261115_202000_initial.down,
    name: '20261115_202000_initial'
  },
];
