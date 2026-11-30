// Skrip Lua dijalankan atomik di Redis (satu perintah = satu transaksi), sehingga saldo tidak bisa balapan / negatif.

/** KEYS: email, uname, user, inv, tx | ARGV: id, email, username, passHash, balance, stick, table, now */
export const REGISTER = `
if redis.call('EXISTS', KEYS[1]) == 1 then return 1 end
if redis.call('EXISTS', KEYS[2]) == 1 then return 2 end
redis.call('SET', KEYS[1], ARGV[1])
redis.call('SET', KEYS[2], ARGV[1])
redis.call('HSET', KEYS[3], 'email', ARGV[2], 'username', ARGV[3], 'passwordHash', ARGV[4], 'balance', ARGV[5], 'stick', ARGV[6], 'table', ARGV[7], 'createdAt', ARGV[8])
redis.call('SADD', KEYS[4], ARGV[6], ARGV[7])
redis.call('LPUSH', KEYS[5], '{"type":"SIGNUP_BONUS","amount":' .. ARGV[5] .. ',"balanceAfter":' .. ARGV[5] .. ',"at":' .. ARGV[8] .. '}')
return 0`;

/** KEYS: user, inv, tx | ARGV: itemId, price, now  -> {kode, saldo}; kode 0 ok, -1 sudah punya, -2 saldo kurang */
export const BUY = `
if redis.call('SISMEMBER', KEYS[2], ARGV[1]) == 1 then return {-1, 0} end
local price = tonumber(ARGV[2])
local bal = tonumber(redis.call('HGET', KEYS[1], 'balance') or '0')
if bal < price then return {-2, bal} end
local nb = redis.call('HINCRBY', KEYS[1], 'balance', -price)
redis.call('SADD', KEYS[2], ARGV[1])
redis.call('LPUSH', KEYS[3], '{"type":"PURCHASE","amount":-' .. price .. ',"itemId":"' .. ARGV[1] .. '","balanceAfter":' .. nb .. ',"at":' .. ARGV[3] .. '}')
redis.call('LTRIM', KEYS[3], 0, 199)
return {0, nb}`;

/** KEYS: match, user, tx | ARGV: userId, reward, status, now, matchId -> {kode, saldo}; -1 sudah selesai, -3 bukan milikmu */
export const FINISH = `
if redis.call('HGET', KEYS[1], 'userId') ~= ARGV[1] then return {-3, 0} end
if redis.call('HGET', KEYS[1], 'status') ~= 'IN_PROGRESS' then return {-1, 0} end
local reward = tonumber(ARGV[2])
redis.call('HSET', KEYS[1], 'status', ARGV[3], 'reward', ARGV[2], 'finishedAt', ARGV[4])
local bal = tonumber(redis.call('HGET', KEYS[2], 'balance') or '0')
if reward > 0 then
  bal = redis.call('HINCRBY', KEYS[2], 'balance', reward)
  redis.call('LPUSH', KEYS[3], '{"type":"MATCH_REWARD","amount":' .. reward .. ',"matchId":"' .. ARGV[5] .. '","balanceAfter":' .. bal .. ',"at":' .. ARGV[4] .. '}')
  redis.call('LTRIM', KEYS[3], 0, 199)
end
return {0, bal}`;
