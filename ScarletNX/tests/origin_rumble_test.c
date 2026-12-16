/* SPDX-License-Identifier: GPL-3.0-or-later
   Copyright 2026 the ScarletNX contributors */
/* Synthetic-clock checks for the Storybook-derived dual-motor pacing. */
#include "nx/runtime/platform/origin_rumble.h"
#include <assert.h>
#include <stdio.h>
#include <string.h>

#define MS 1000000ull

int main(void) {
    OriginRumble state;
    memset(&state, 0, sizeof state);

    origin_rumble_submit(&state, 1000, 2000, 1 * MS);
    assert(state.send && state.out_low == 1000 && state.out_high == 2000 && state.out_duration_ms == 30000);

    /* A small ramp-in does not flood the controller. */
    origin_rumble_submit(&state, 1500, 2200, 5 * MS);
    assert(!state.send && state.pending);
    assert(state.sent_low == 1000 && state.sent_high == 2000);

    /* A large upward jump leaves early at 12 ms, preserving the hit's peak. */
    origin_rumble_submit(&state, 12000, 9000, 16 * MS);
    assert(state.send && state.sent_low == 12000 && state.sent_high == 9000);

    /* Ordinary changes wait for the 40 ms window. */
    origin_rumble_submit(&state, 14000, 6000, 57 * MS);
    assert(state.send && state.sent_low == 14000 && state.sent_high == 6000);
    origin_rumble_submit(&state, 9000, 4000, 64 * MS);
    assert(!state.send && state.pending);
    origin_rumble_submit(&state, 9000, 4000, 100 * MS);
    assert(state.send && state.out_low == 9000 && state.out_high == 4000);

    /* Jitter below the deadband while running is ignored. */
    origin_rumble_submit(&state, 9100, 3900, 145 * MS);
    assert(!state.send && !state.pending);
    assert(state.sent_low == 9000 && state.sent_high == 4000);

    /* Stop goes out immediately rather than waiting for a pacing window. */
    origin_rumble_submit(&state, 0, 0, 150 * MS);
    assert(state.send && state.out_low == 0 && state.out_high == 0 && state.out_duration_ms == 0);
    origin_rumble_submit(&state, 0, 0, 155 * MS);
    assert(!state.send);

    /* A fresh active command starts immediately again. */
    origin_rumble_submit(&state, 5000, 0, 225 * MS);
    assert(state.send && state.out_low == 5000 && state.out_high == 0);

    /* SDL's 30 s deadline is refreshed before it can expire. */
    origin_rumble_submit(&state, 5000, 0, (225 + 20001) * MS);
    assert(state.send && state.out_low == 5000 && state.out_duration_ms == 30000);

    /* Standard eccentric motors: linear at 100%, low-amplitude lift at boost. */
    assert(origin_rumble_motor_level(0, 100, 200) == 0);
    assert(origin_rumble_motor_level(655, 100, 100) == 655);
    assert(origin_rumble_motor_level(655, 50, 100) == 327);
    assert(origin_rumble_motor_level(655, 100, 0) == 0);
    uint16_t one_percent = origin_rumble_motor_level(655, 100, 200);
    assert(one_percent > 13000 && one_percent < 13200); /* sqrt(1%) * 2 = 20% */
    assert(origin_rumble_motor_level(1, 100, 200) == 6554); /* 10% launch floor */
    assert(origin_rumble_motor_level(32767, 100, 200) == 65535); /* clipped at full */

    puts("origin_rumble_test: all checks passed");
    return 0;
}
