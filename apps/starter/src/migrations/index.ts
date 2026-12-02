import * as migration_20261202_215000_initial from './20261202_215000_initial';

export const migrations = [
  {
    up: migration_20261202_215000_initial.up,
    down: migration_20261202_215000_initial.down,
    name: '20261202_215000_initial'
  },
];
