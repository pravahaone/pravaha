import * as migration_20261211_053025_initial from './20261211_053025_initial';

export const migrations = [
  {
    up: migration_20261211_053025_initial.up,
    down: migration_20261211_053025_initial.down,
    name: '20261211_053025_initial'
  },
];
