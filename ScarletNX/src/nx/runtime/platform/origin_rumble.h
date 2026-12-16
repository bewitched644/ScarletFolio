/* SPDX-License-Identifier: GPL-3.0-or-later
   Copyright 2026 the ScarletNX contributors */
/* Dual-motor rumble pacing for Origins.

   The scheduling policy follows the project's Storybook reference: keep a
   quiet motor steady, coalesce rapid updates into a 40 ms window, but let a
   sudden large rise leave after 12 ms so a hit's peak is not lost. The state
   is independent of SDL and can be tested with a synthetic clock. */
#ifndef SNX_ORIGIN_RUMBLE_H
#define SNX_ORIGIN_RUMBLE_H
#include <stdint.h>

typedef struct {
    uint16_t sent_low, sent_high;
    uint16_t want_low, want_high;
    uint64_t sent_ns;
    int pending;
    /* Result of the latest submit: send these values when send is non-zero. */
    uint16_t out_low, out_high;
    uint32_t out_duration_ms;
    int send;
} OriginRumble;

/* Submit the motors' current target and logical timestamp in nanoseconds.
   When state->send is set, pass out_low/out_high and out_duration_ms to SDL. */
void origin_rumble_submit(OriginRumble* state, uint16_t low, uint16_t high, uint64_t now_ns);
/* A standard eccentric motor's output level. gain<=100 is linear; Origins
   boost (>100) lifts low amplitudes with a square-root curve and 10% floor. */
uint16_t origin_rumble_motor_level(uint32_t raw, unsigned base_percent, unsigned gain_percent);

#endif
