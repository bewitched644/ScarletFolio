/* SPDX-License-Identifier: GPL-3.0-or-later
   Copyright 2026 the ScarletNX contributors */
#include "origin_rumble.h"
#include <math.h>

#define RUMBLE_MIN_NS 40000000ull
#define RUMBLE_SURGE_NS 12000000ull
#define RUMBLE_KEEPALIVE_NS 20000000000ull
#define RUMBLE_SURGE_STEP 8192
#define RUMBLE_DEADBAND 512
#define RUMBLE_DURATION_MS 30000u

static int difference(uint16_t a, uint16_t b) { return a > b ? (int)(a - b) : (int)(b - a); }
static int surge(uint16_t low, uint16_t high, uint16_t was_low, uint16_t was_high) {
    return (int)low - (int)was_low >= RUMBLE_SURGE_STEP || (int)high - (int)was_high >= RUMBLE_SURGE_STEP;
}
static void emit(OriginRumble* state, uint16_t low, uint16_t high, uint64_t now_ns) {
    state->sent_low = low;
    state->sent_high = high;
    state->sent_ns = now_ns;
    state->pending = 0;
    state->out_low = low;
    state->out_high = high;
    state->out_duration_ms = low || high ? RUMBLE_DURATION_MS : 0;
    state->send = 1;
}

void origin_rumble_submit(OriginRumble* state, uint16_t low, uint16_t high, uint64_t now_ns) {
    uint64_t elapsed = now_ns >= state->sent_ns ? now_ns - state->sent_ns : 0;
    int active = low || high;
    int was = state->sent_low || state->sent_high;
    state->send = 0;
    if (!active) {
        state->pending = 0;
        if (was) emit(state, 0, 0, now_ns); /* stop at once */
        return;
    }
    if (!was || elapsed > RUMBLE_KEEPALIVE_NS) {
        emit(state, low, high, now_ns); /* start from rest, or refresh SDL's deadline */
        return;
    }
    state->want_low = low;
    state->want_high = high;
    state->pending = 1;
    if (elapsed < RUMBLE_MIN_NS && !(elapsed >= RUMBLE_SURGE_NS && surge(low, high, state->sent_low, state->sent_high)))
        return;
    if (difference(low, state->sent_low) < RUMBLE_DEADBAND && difference(high, state->sent_high) < RUMBLE_DEADBAND) {
        state->pending = 0; /* ignore tiny waveform jitter while already running */
        return;
    }
    emit(state, low, high, now_ns);
}

uint16_t origin_rumble_motor_level(uint32_t raw, unsigned base_percent, unsigned gain_percent) {
    if (!raw || !base_percent || !gain_percent) return 0;
    raw = raw * base_percent / 100;
    if (!raw) return 0;
    if (raw > 65535) raw = 65535;
    if (gain_percent <= 100) {
        uint32_t linear = raw * gain_percent / 100;
        return (uint16_t)(linear > 65535 ? 65535 : linear);
    }
    double mapped = sqrt((double)raw / 65535.0) * ((double)gain_percent / 100.0);
    if (mapped < 0.10) mapped = 0.10;
    if (mapped > 1.0) mapped = 1.0;
    return (uint16_t)(mapped * 65535.0 + 0.5);
}
