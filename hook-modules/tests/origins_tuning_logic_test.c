/* SPDX-License-Identifier: GPL-3.0-or-later
 * Host-side regression checks for the pure Storybook 0.1.7 clock and aspect logic used by origins_tuning.
 */
#include "../src/origins_tuning.c"

#include <stdio.h>

static int failures;

#define CHECK(condition, message)                                                                                    \
    do {                                                                                                           \
        if (!(condition)) {                                                                                        \
            printf("FAIL: %s (line %d)\n", message, __LINE__);                                                   \
            failures++;                                                                                            \
        }                                                                                                          \
    } while (0)

static int near(float a, float b, float tolerance) {
    float d = a - b;
    return d > -tolerance && d < tolerance;
}

int main(void) {
    /* 0.1.7: 60 FPS gameplay keeps fixed cutscenes at 30 unless the separate cutscene option is 60. */
    CHECK(should_force_cutscene(60, 60, 1) == 1, "60 FPS gameplay plus cutscene_fps=60 must unlock fixed cutscenes");
    CHECK(should_force_cutscene(60, 30, 1) == 0, "default cutscene_fps=30 must remain on the console cadence");
    CHECK(should_force_cutscene(120, 30, 1) == 1, "above 60 FPS cutscenes follow the target rate");
    CHECK(should_force_cutscene(30, 60, 1) == 0, "cutscene choice must not enable anything while gameplay stays native 30");
    CHECK(should_force_cutscene(60, 60, 0) == 0, "measured gameplay frames are not fixed-step cutscenes");

    /* scene_step.h: bounded catch-up, no burst after a long stall, alternating second pass. */
    float owed = 0.0f;
    float k = scene_step(&owed, 10.0f, 1.0f);
    CHECK(k > 1.99f && k <= 2.0f, "a stalled fixed scene catches up at the 2.0 step ceiling");
    CHECK(owed >= 7.9f && owed <= 8.1f, "debt after one bounded catch-up step is retained");
    float on_time = scene_step(&owed, 1.0f, 1.0f);
    CHECK(on_time >= 0.005f && on_time <= 2.0f, "scene step always stays inside the safe range");
    owed = 0.0f;
    CHECK(near(scene_step(&owed, 1.0f, 1.0f), 1.0f, 0.01f), "an on-time fixed step stays one 30 Hz frame");
    int half = 0;
    CHECK(scene_second(&half, 1) == 0 && half == 1, "first unlocked frame runs kind one");
    CHECK(scene_second(&half, 1) == 1 && half == 0, "second unlocked frame runs kind two");
    CHECK(scene_second(&half, 1) == 0 && half == 1, "kind one and kind two alternate");
    CHECK(scene_second(&half, 0) == 0 && half == 0, "a two-pass frame resets alternation");

    /* 0.1.7 sb_dims: docked and handheld dimensions, then camera uses their rounded ratio. */
    g_aspect = 0.0f;
    uint32_t w = 0, h = 0;
    aspect_dims(0, &w, &h);
    CHECK(w == 1600 && h == 900, "native docked dimensions remain 1600x900");
    aspect_dims(1, &w, &h);
    CHECK(w == 1280 && h == 720, "native handheld dimensions remain 1280x720");
    g_aspect = 64.0f / 27.0f;
    aspect_dims(0, &w, &h);
    CHECK(w == 2132 && h == 900, "21:9 docked expands to 2132x900");
    aspect_dims(1, &w, &h);
    CHECK(w == 1708 && h == 720, "21:9 handheld expands independently to 1708x720");
    g_rendered_handheld = 0;
    float docked_aspect = rendered_aspect();
    g_rendered_handheld = 1;
    float handheld_aspect = rendered_aspect();
    CHECK(near(docked_aspect, 2132.0f / 900.0f, 0.00001f), "docked camera uses the rounded docked ratio");
    CHECK(near(handheld_aspect, 1708.0f / 720.0f, 0.00001f), "handheld camera uses the rounded handheld ratio");
    CHECK(near((float)(2132.0 / 900.0), (float)(1708.0 / 720.0), 0.01f) && docked_aspect != handheld_aspect,
          "docked and handheld rounded ratios are distinct");
    g_aspect = 4.0f / 3.0f;
    aspect_dims(0, &w, &h);
    CHECK(w == 1600 && h == 1200, "4:3 docked expands vertically to 1600x1200");
    aspect_dims(1, &w, &h);
    CHECK(w == 1280 && h == 960, "4:3 handheld expands vertically to 1280x960");
    g_aspect = 0.0f;
    g_rendered_handheld = 0;
    CHECK(rendered_aspect() == 0.0f, "disabled wide mode reports no rendered override");

    /* 0.1.7 fps_ci: at 120 FPS a countdown loses one 60 Hz tick every second update, not one every update. */
    const uint64_t key = 0x7101530C70ULL, field = 0x12345678ULL;
    g_fps_uncap = 0;
    CHECK(fps_ci(key, field, 10, 1, -1) == 1, "30/60 mode keeps the original one-tick decrement");
    g_fps_uncap = 1;
    g_fc_updates = 1;
    g_fc_due_table[1] = 0;
    g_fc_due_table[2] = 0;
    g_fc_due_table[3] = 1;
    CHECK(fps_ci(key, field, 10, 1, -1) == 1, "first high-FPS visit receives one whole due frame");
    g_fc_updates = 2;
    CHECK(fps_ci(key, field, 10, 1, -1) == 0, "second 120 Hz update receives no whole 60 Hz frame");
    g_fc_updates = 3;
    CHECK(fps_ci(key, field, 10, 1, -1) == 1, "third 120 Hz update catches the accumulated whole frame");
    g_fc_updates = 4;
    g_fc_due_table[4] = 2;
    CHECK(fps_ci(key, field, 10, 1, 1) == 1, "an up-counter is limited to one tick per update");
    CHECK(fps_ci(0x7101530BE4ULL, 0x87654321ULL, 10, 1, 1) == 1, "a newly seen counter starts at one due frame");
    g_fps_uncap = 0;

    if (failures) {
        printf("origins_tuning logic: %d failure(s)\n", failures);
        return 1;
    }
    printf("origins_tuning logic: all checks passed\n");
    return 0;
}
