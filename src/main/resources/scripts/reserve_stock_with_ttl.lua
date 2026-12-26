-- KEYS[1]: stock key (v4:inventory:stock:{listingId})
-- KEYS[2]: reservation key (v4:inventory:reservation:{userId}:{listingId}); its TTL is how long the hold lasts
-- KEYS[3]: holds hash (v4:inventory:holds:{listingId}); field userId, value the units taken from stock
-- ARGV[1]: requested quantity
-- ARGV[2]: PostgreSQL available quantity, used when the stock key does not exist
-- ARGV[3]: TTL in seconds for the reservation; a running hold that lasts longer keeps its own time
-- ARGV[4]: userId
-- ARGV[5]: least remaining seconds of a hold that is reused as it is
-- Returns the remaining stock, or -1 when it is insufficient.

local stockKey = KEYS[1]
local reservationKey = KEYS[2]
local holdsKey = KEYS[3]
local requestedQty = tonumber(ARGV[1])
local defaultStock = tonumber(ARGV[2])
local ttlSeconds = tonumber(ARGV[3])
local userId = ARGV[4]
local minRemainingSeconds = tonumber(ARGV[5])

-- An ended reservation still has its units in the hash until they are reclaimed, so its owner takes only the
-- difference. A reservation without a hash entry was written before the hash existed.
local live = redis.call('GET', reservationKey)
local held = tonumber(redis.call('HGET', holdsKey, userId) or live) or 0
local delta = requestedQty - held

if live and held > 0 and delta <= 0 then
    redis.call('HSETNX', holdsKey, userId, held)
    if redis.call('TTL', reservationKey) < minRemainingSeconds then
        redis.call('EXPIRE', reservationKey, minRemainingSeconds)
    end
    return tonumber(redis.call('GET', stockKey)) or 0
end

local currentStock = tonumber(redis.call('GET', stockKey))

if not currentStock then
    if not defaultStock or defaultStock <= 0 then
        return -1 -- Stock key does not exist and no valid default
    end
    currentStock = defaultStock
    for _, quantity in ipairs(redis.call('HVALS', holdsKey)) do
        currentStock = currentStock - tonumber(quantity)
    end
end

if currentStock < delta then
    return -1 -- Insufficient stock
end

local remaining = currentStock - delta
redis.call('SET', stockKey, remaining)
-- TTL is negative when the key does not exist. Raising the quantity in checkout must not cut an accepted offer's hold.
redis.call('SET', reservationKey, requestedQty, 'EX', math.max(ttlSeconds, redis.call('TTL', reservationKey)))
redis.call('HSET', holdsKey, userId, requestedQty)
return remaining
