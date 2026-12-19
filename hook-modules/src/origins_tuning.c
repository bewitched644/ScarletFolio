/* SPDX-License-Identifier: GPL-3.0-or-later
 * Portions adapted from Storybook 0.1.7 games/storybook/runtime/game_shim_eh.c
 * and scene_step.h. This file is a ScarletNX hook-module library, not Storybook code.
 */
#include "nx/nn/snx_hook_module.h"

#include <stdint.h>
#include <stdlib.h>
#include <string.h>

#define ORIGINS_TITLE 0x0100CF5010FEC000ULL
#define ORIGINS_MAIN_BUILD_ID "a1ce2940d813acaba84073fdcc103d09caf93ded"

#define SB_STATE_FLAGS_OFF 0x1DB5260ULL
#define SB_FPS_MAILBOX_OFF 0x4B27ED8ULL
#define SB_PRESENT_REQ_OFF 0x50CE170ULL
#define SB_PRESENT_CUR_OFF 0x50CE174ULL
#define SB_MAIN_PASS_RET_OFF 0x0FF9EE0ULL
#define SB_UI_ORTHO_PTR_OFF 0x50CF800ULL
#define SB_GRAPHICS_DEVICE_PTR_OFF 0x50CDCD0ULL
#define SB_WIDE_DISPATCH_OFF 0x119D2B0ULL
#define SB_GLOBAL_STEP_OFF 0x1D5BBD8ULL

enum { COUNTER_TIME_DELAY, COUNTER_TIME_FREEZE, COUNTER_REPEAT, COUNTER_RUMBLE_0, COUNTER_RUMBLE_1, COUNTER_RUMBLE_2, COUNTER_RUMBLE_3, COUNTER_COUNT };

static const SnxHookHost* g_host;
static uint64_t g_main_base;
static float g_aspect;
static int g_target_fps = 30;
static int g_cutscene_fps = 30;
static int g_fps_uncap;
static int g_one_pass;
static int g_fps_forced;
static int g_half;
static int g_was_fixed;
static float g_owed;
static int g_rendered_handheld;
static int g_logged_aspect;
static int g_logged_gfx;
static int g_logged_device;
static int g_clock_debug;
static int32_t g_counter_result[COUNTER_COUNT];
static int g_counter_logged[COUNTER_COUNT];
static volatile uint64_t g_fc_updates;
static float g_fc_stable[256];
static uint64_t g_fc_due_table[256];

typedef struct {
    uint64_t key, field, last_update, last_output;
    int64_t now, carry;
    float stable;
} FcCounter;

#define FC_COUNTERS 4096
static FcCounter g_fc_counters[FC_COUNTERS];

static uint64_t guest_addr(uint64_t offset) { return g_main_base ? g_main_base + offset : 0; }

static uint32_t rd32(const SnxHookCpu* cpu, uint64_t addr) {
    uint32_t value = 0;
    if (g_host) g_host->read(cpu, addr, &value, sizeof value);
    return value;
}

static uint64_t rd64(const SnxHookCpu* cpu, uint64_t addr) {
    uint64_t value = 0;
    if (g_host) g_host->read(cpu, addr, &value, sizeof value);
    return value;
}

static float rdf32(const SnxHookCpu* cpu, uint64_t addr) {
    uint32_t bits = rd32(cpu, addr);
    float value;
    memcpy(&value, &bits, sizeof value);
    return value;
}

static void wr32(SnxHookCpu* cpu, uint64_t addr, uint32_t value) {
    if (g_host) g_host->write(cpu, addr, &value, sizeof value);
}

static void wrf32(SnxHookCpu* cpu, uint64_t addr, float value) {
    uint32_t bits;
    memcpy(&bits, &value, sizeof bits);
    wr32(cpu, addr, bits);
}

/* scene_step.h from Storybook: real-time step for fixed-step cutscenes. */
static float scene_step(float* owed, float due, float even) {
    float o = *owed + due - even, k = even;
    if (o > 90.0f) o = 90.0f;
    if (o > even) k += (o - even) / 8.0f;
    else if (o < -even) k += (o + even) / 8.0f;
    if (k < 0.005f) k = 0.005f;
    if (k > 2.0f) k = 2.0f;
    *owed = o + even - k;
    return k;
}

static int scene_second(int* half, int one) {
    int second = one && *half;
    *half = one && !*half;
    return second;
}

/* Storybook 0.1.7 keeps title/menu/fixed-step cutscenes at the console's 30 fps unless cutscene_fps=60 is requested. */
static int should_force_cutscene(int target_fps, int cutscene_fps, int cutscene_fixed) {
    return target_fps >= 60 && (cutscene_fps == 60 || target_fps > 60) && cutscene_fixed;
}

/* Storybook 0.1.7 lifter/fps.rs + game_shim_eh.c fps_ci: distribute whole 60 Hz frames due across updates of the
 * real-time clock. Only the integer counter sites listed in the game's fps_counters.txt are used by Origins. */
static uint64_t fc_hash(uint64_t a) {
    a ^= a >> 33;
    a *= 0xff51afd7ed558ccdULL;
    a ^= a >> 33;
    return a;
}

static FcCounter* fc_find(uint64_t key, uint64_t field) {
    uint64_t h = fc_hash(key * 0x9E3779B97F4A7C15ULL ^ field);
    FcCounter* victim = NULL;
    for (int i = 0; i < 8; i++) {
        FcCounter* r = &g_fc_counters[(h + (uint64_t)i) % FC_COUNTERS];
        uint64_t k = __atomic_load_n(&r->key, __ATOMIC_ACQUIRE);
        if (k == key && r->field == field) return r;
        if (!k) {
            if (__atomic_compare_exchange_n(&r->key, &k, key, 0, __ATOMIC_ACQ_REL, __ATOMIC_ACQUIRE)) {
                r->field = field;
                r->last_update = ~0ULL;
                r->now = r->carry = 0;
                return r;
            }
            if (k == key && r->field == field) return r;
            continue;
        }
        if (!victim || r->last_update < victim->last_update) victim = r;
    }
    victim->key = key;
    victim->field = field;
    victim->last_update = ~0ULL;
    victim->now = victim->carry = 0;
    return victim;
}

static int64_t fc_visit(uint64_t key, uint64_t field, FcCounter** found) {
    uint64_t n = __atomic_load_n(&g_fc_updates, __ATOMIC_ACQUIRE);
    uint64_t cumulative = g_fc_due_table[n & 255];
    FcCounter* r = fc_find(key, field);
    int64_t due;
    if (r->last_update == n) {
        due = r->now;
    } else {
        if (r->last_update == n - 1) {
            due = (int64_t)(cumulative - r->last_output);
            if (due < 0) due = 0;
            if (due > 4) due = 4;
            due += r->carry;
        } else {
            due = 1;
        }
        r->carry = 0;
        if (due > 8) {
            r->carry = due - 8;
            due = 8;
        }
        r->now = due;
    }
    r->last_output = cumulative;
    r->last_update = n;
    *found = r;
    return due;
}

static void fc_limit(FcCounter* r, int64_t* due, int64_t keep) {
    if (*due > keep) {
        r->carry += *due - keep;
        if (r->carry > 8) r->carry = 8;
        *due = keep;
    }
}

static uint32_t fps_ci(uint64_t key, uint64_t field, uint32_t loaded, int factor, int sign) {
    if (!g_fps_uncap || !g_fc_updates) return (uint32_t)factor;
    FcCounter* r = NULL;
    int64_t due = fc_visit(key, field, &r);
    int32_t before = (int32_t)loaded;
    if (sign < 0 && before == 0) {
        r->carry = 0;
        return (uint32_t)factor;
    }
    if (sign < 0)
        fc_limit(r, &due, before > factor ? 1 + (before - factor) / factor : 1);
    else
        fc_limit(r, &due, 1);
    return (uint32_t)(factor * due);
}

static double approximate_tan(double x) {
    double x2 = x * x, cf = 19.0;
    for (int k = 17; k >= 1; k -= 2) cf = (double)k - x2 / cf;
    return x / cf;
}

static double approximate_sqrt(double x);

static double approximate_atan(double x) {
    int inv = 0;
    if (x > 1.0) {
        x = 1.0 / x;
        inv = 1;
    }
    double u = x / (1.0 + approximate_sqrt(1.0 + x * x));
    double u2 = u * u, sum = 0.0, term = u;
    for (int k = 0; k < 12; k++) {
        sum += term / (double)(2 * k + 1);
        term *= -u2;
    }
    double r = 2.0 * sum;
    return inv ? 1.5707963267948966 - r : r;
}

static double approximate_sqrt(double x) {
    if (x <= 0.0) return 0.0;
    double y = x > 1.0 ? x : 1.0;
    for (int i = 0; i < 16; i++) y = 0.5 * (y + x / y);
    return y;
}

static void aspect_dims(int handheld, uint32_t* w, uint32_t* h) {
    uint32_t bw = handheld ? 1280u : 1600u;
    uint32_t bh = handheld ? 720u : 900u;
    if (g_aspect > 0.0f) {
        if (g_aspect > 16.0f / 9.0f) {
            uint32_t nw = (uint32_t)((double)bh * (double)g_aspect + 2.0) & ~3u;
            if (nw < bw) nw = bw;
            if (nw > 8192u) nw = 8192u;
            bw = nw;
        } else {
            uint32_t nh = (uint32_t)((double)bw / (double)g_aspect + 2.0) & ~3u;
            if (nh < bh) nh = bh;
            if (nh > 4320u) nh = 4320u;
            bh = nh;
        }
    }
    *w = bw;
    *h = bh;
}

static double aspect_mem_scale(void) {
    if (g_aspect <= 0.0f) return 1.0;
    return g_aspect > 16.0f / 9.0f ? (double)g_aspect * 9.0 / 16.0 : (16.0 / 9.0) / (double)g_aspect;
}

/* Camera and UI use the aspect of the dimensions actually selected for docked/handheld rendering. */
static float rendered_aspect(void) {
    if (g_aspect <= 0.0f) return 0.0f;
    uint32_t w = 0, h = 0;
    aspect_dims(g_rendered_handheld, &w, &h);
    return (w > 0 && h > 0) ? (float)((double)w / (double)h) : g_aspect;
}

static void frame_clock(const SnxHookHost* host, SnxHookCpu* cpu) {
    static int last_mode = -1;
    uint64_t obj = host->reg(cpu, 0);
    uint32_t flags = rd32(cpu, guest_addr(SB_STATE_FLAGS_OFF));
    uint32_t cur_present = rd32(cpu, guest_addr(SB_PRESENT_CUR_OFF));
    uint64_t mailbox_before = rd64(cpu, guest_addr(SB_FPS_MAILBOX_OFF));

    if (g_target_fps >= 60) {
        int had_bit23 = (flags & 0x00800000u) != 0;
        if (had_bit23) {
            flags &= ~0x00800000u;
            wr32(cpu, guest_addr(SB_STATE_FLAGS_OFF), flags);
        }
        uint64_t req60 = 0x0000000200000001ULL;
        host->write(cpu, guest_addr(SB_FPS_MAILBOX_OFF), &req60, sizeof req60);
        if (had_bit23 && (uint32_t)host->reg(cpu, 1) == 0 && (flags & 0x50000000u) != 0x50000000u &&
            cur_present != 2) {
            uint8_t vector[16];
            host->vreg(cpu, 0, vector);
            float one = 1.0f;
            memcpy(vector, &one, sizeof one);
            host->set_vreg(cpu, 0, vector);
            host->set_reg(cpu, 1, 1);
        }
    }

    int fixed = (uint32_t)host->reg(cpu, 1) == 0;
    uint8_t vector[16];
    host->vreg(cpu, 0, vector);
    float s0;
    memcpy(&s0, vector, sizeof s0);
    int cutscene_fixed = fixed && s0 == 1.0f && (flags & 0x50000000u) == 0x50000000u;
    int load_fixed = fixed && s0 == 4.0f;
    g_fps_forced = should_force_cutscene(g_target_fps, g_cutscene_fps, cutscene_fixed);
    g_one_pass = g_fps_forced;

    int mode = load_fixed ? 2 : cutscene_fixed ? (g_fps_forced ? 3 : 1) : fixed ? 4 : 0;
    if (mode != last_mode) {
        static const char* const mode_names[] = {"gameplay measured", "cutscene fixed 30fps", "loading 15fps",
                                                "cutscene fixed unlocked", "stock fixed"};
        host->log(SNX_HOOK_LOG_INFO,
                  "origins_tuning: FPS clock mode=%d (%s), target=%d fps, cutscene=%d fps, uncap=%d", mode,
                  mode_names[mode], g_target_fps, g_cutscene_fps, g_fps_uncap);
        last_mode = mode;
    }

    host->run_original(cpu);
    if (g_target_fps >= 60 && g_clock_debug < 6) {
        uint32_t flags_after = rd32(cpu, guest_addr(SB_STATE_FLAGS_OFF));
        uint64_t mailbox_after = rd64(cpu, guest_addr(SB_FPS_MAILBOX_OFF));
        uint8_t after_vector[16];
        host->vreg(cpu, 0, after_vector);
        float s0_after;
        memcpy(&s0_after, after_vector, sizeof s0_after);
        host->log(SNX_HOOK_LOG_INFO,
                  "origins_tuning clock debug %d: flags %08x->%08x mailbox %016llx->%016llx w1 %llu->%llu s0 %.3f->%.3f present %u",
                  g_clock_debug, flags, flags_after, (unsigned long long)mailbox_before,
                  (unsigned long long)mailbox_after, (unsigned long long)host->reg(cpu, 1),
                  (unsigned long long)host->reg(cpu, 1), s0, s0_after, cur_present);
        g_clock_debug++;
    }

    if (cutscene_fixed) {
        float v = rdf32(cpu, obj + 272);
        float ms = rdf32(cpu, obj + 288);
        float even = g_one_pass ? (g_fps_uncap ? 30.0f / (float)g_target_fps : 0.5f) : 1.0f;
        float due = (ms > 0.0f && ms == ms) ? ms / (1000.0f / 30.0f) : even;
        if (!g_was_fixed || (flags & 0x4001u)) {
            g_owed = 0.0f;
            due = even;
        }
        float k = scene_step(&g_owed, due, even);
        v *= g_one_pass ? (2.0f * k) : k;
        wrf32(cpu, obj + 272, v);
    } else if (load_fixed && g_fps_uncap) {
        float ms = rdf32(cpu, obj + 288);
        float per = rdf32(cpu, obj + 284);
        if (per > 0.0f && ms > 0.0f && ms == ms) {
            float v = ms / per;
            if (v < 0.01f) v = 0.01f;
            if (v > 4.0f) v = 4.0f;
            wrf32(cpu, obj + 272, v);
        }
    }
    g_was_fixed = cutscene_fixed;

    /* Above 60 FPS Storybook 0.1.7 lowers the measured gameplay step floor and leaves the native global override alone. */
    if (!fixed && g_fps_uncap) {
        float override = rdf32(cpu, guest_addr(SB_GLOBAL_STEP_OFF));
        float ms = rdf32(cpu, obj + 288);
        float per = rdf32(cpu, obj + 284);
        if (!(override > 0.0f) && per > 0.0f && ms == ms) {
            float step = ms / per;
            if (step < 0.01f) step = 0.01f;
            if (step > 2.0f) step = 2.0f;
            wrf32(cpu, obj + 272, step);
            wrf32(cpu, obj + 276, 0.0f);
        }
    }

    /* Publish this update's step for the frame-locked integer counters (Storybook 0.1.7 h_frame_clock). */
    {
        static double accumulated;
        static uint64_t cumulative;
        float step = rdf32(cpu, obj + 272);
        accumulated += (step > 0.0f && step == step) ? (double)step : 0.0;
        int whole = (int)(accumulated + 1e-6);
        if (whole > 4) {
            whole = 4;
            accumulated = 4.0;
        }
        accumulated -= whole;
        if (accumulated < 0.0) accumulated = 0.0;
        cumulative += (uint64_t)whole;
        uint64_t next_index = (g_fc_updates + 1) & 255;
        g_fc_due_table[next_index] = cumulative;
        g_fc_stable[next_index] = (step > 0.0f && step == step) ? step : 1.0f;
    }
    __atomic_store_n(&g_fc_updates, g_fc_updates + 1, __ATOMIC_RELEASE);
}

static void apply_ui_ortho(SnxHookCpu* cpu, uint64_t base) {
    if (g_aspect <= 0.0f) return;
    if (!base) return;
    uint32_t dw = 0, dh = 0;
    aspect_dims(g_rendered_handheld, &dw, &dh);
    double ra = dh ? (double)dw / (double)dh : (double)g_aspect;
    float l = 0.0f, r = 1280.0f, t = 0.0f, b = 720.0f;
    if (ra > 16.0 / 9.0 + 1e-4) {
        double px = (720.0 * ra - 1280.0) * 0.5;
        l = (float)-px;
        r = (float)(1280.0 + px);
    } else if (ra < 16.0 / 9.0 - 1e-4) {
        double py = (1280.0 / ra - 720.0) * 0.5;
        t = (float)-py;
        b = (float)(720.0 + py);
    }
    if (!g_logged_aspect) {
        g_host->log(SNX_HOOK_LOG_INFO, "origins_tuning: aspect %.4f -> %ux%u, UI ortho [%.1f..%.1f]", g_aspect, dw, dh,
                    l, r);
        g_logged_aspect = 1;
    }
    for (int i = 0; i < 3; i++) {
        uint64_t o = base + (uint64_t)i * 0x40ULL;
        wrf32(cpu, o + 0x18, l);
        wrf32(cpu, o + 0x1c, r);
        wrf32(cpu, o + 0x20, t);
        wrf32(cpu, o + 0x24, b);
        wr32(cpu, o + 0x30, 1u);
    }
}

static void main_pass(const SnxHookHost* host, SnxHookCpu* cpu) {
    if (host->reg(cpu, 30) == guest_addr(SB_MAIN_PASS_RET_OFF)) {
        if (g_fps_forced && rd32(cpu, guest_addr(SB_PRESENT_REQ_OFF)) == 1) {
            wr32(cpu, guest_addr(SB_PRESENT_REQ_OFF), 0);
        }
        if (g_one_pass) {
            uint64_t x20 = host->reg(cpu, 20) & ~(uint64_t)0x10000000ULL;
            host->set_reg(cpu, 20, x20);
            if (scene_second(&g_half, g_one_pass)) {
                uint32_t flags = rd32(cpu, guest_addr(SB_STATE_FLAGS_OFF)) & ~0x08000000u;
                wr32(cpu, guest_addr(SB_STATE_FLAGS_OFF), flags);
                host->set_reg(cpu, 20, host->reg(cpu, 20) & ~(uint64_t)0x08000000ULL);
            }
        } else {
            g_half = 0;
        }
    }
    host->run_original(cpu);
}

/* The seven store sites listed by Storybook 0.1.7 games/storybook/lifter/fps_counters.txt. The launcher's pchtxt sends
 * their +/-1 instruction and following flag-dependent branch(es) through the same routed RET used by wide sites. */
static void counter_op(const SnxHookHost* host, SnxHookCpu* cpu, int id, uint64_t store_off, uint32_t base_reg,
                       uint64_t field_off, uint32_t src_reg, uint32_t dst_reg, int sign) {
    uint32_t loaded = (uint32_t)host->reg(cpu, src_reg);
    uint64_t field = host->reg(cpu, base_reg) + field_off;
    uint32_t due = fps_ci(guest_addr(store_off), field, loaded, 1, sign);
    uint32_t result = sign > 0 ? loaded + due : loaded - due;
    host->set_reg(cpu, dst_reg, result);
    g_counter_result[id] = (int32_t)result;
    if (g_fps_uncap && !g_counter_logged[id]) {
        static const char* const names[COUNTER_COUNT] = {"hit-stop delay", "hit-stop freeze", "input repeat",
                                                         "rumble blend 0", "rumble blend 1", "rumble blend 2",
                                                         "rumble blend 3"};
        host->log(SNX_HOOK_LOG_INFO, "origins_tuning: frame counter %s loaded=%d due=%u result=%d", names[id],
                  (int32_t)loaded, due, (int32_t)result);
        g_counter_logged[id] = 1;
    }
}

static void counter_branch(const SnxHookHost* host, SnxHookCpu* cpu, int id, int condition, uint64_t target_off) {
    if (condition) host->set_reg(cpu, 30, guest_addr(target_off));
    /* Otherwise x30 is already the patched branch's fall-through address. */
    (void)id;
}

static void wide_site_dispatch(const SnxHookHost* host, SnxHookCpu* cpu) {
    uint64_t site_ret = host->reg(cpu, 30);
    if (site_ret == guest_addr(0x146F454ULL)) {
        counter_op(host, cpu, COUNTER_TIME_DELAY, 0x146F458ULL, 14, 0x38, 15, 15, -1);
    } else if (site_ret == guest_addr(0x146F458ULL)) {
        counter_branch(host, cpu, COUNTER_TIME_DELAY, g_counter_result[COUNTER_TIME_DELAY] < 0, 0x146F4D8ULL);
    } else if (site_ret == guest_addr(0x146F4E0ULL)) {
        counter_op(host, cpu, COUNTER_TIME_FREEZE, 0x146F4E0ULL, 14, 0x34, 15, 15, -1);
    } else if (site_ret == guest_addr(0x146F4E8ULL)) {
        counter_branch(host, cpu, COUNTER_TIME_FREEZE, g_counter_result[COUNTER_TIME_FREEZE] > 0, 0x146F508ULL);
    } else if (site_ret == guest_addr(0x1530BE4ULL)) {
        counter_op(host, cpu, COUNTER_REPEAT, 0x1530BE4ULL, 19, 0x30, 9, 9, 1);
    } else if (site_ret == guest_addr(0x1530C6CULL)) {
        counter_op(host, cpu, COUNTER_RUMBLE_0, 0x1530C70ULL, 19, 0x48, 8, 9, -1);
    } else if (site_ret == guest_addr(0x1530C70ULL)) {
        counter_branch(host, cpu, COUNTER_RUMBLE_0, g_counter_result[COUNTER_RUMBLE_0] < 0, 0x1530CA0ULL);
    } else if (site_ret == guest_addr(0x1530C78ULL)) {
        counter_branch(host, cpu, COUNTER_RUMBLE_0, g_counter_result[COUNTER_RUMBLE_0] != 0, 0x1530CB8ULL);
    } else if (site_ret == guest_addr(0x1530D08ULL)) {
        counter_op(host, cpu, COUNTER_RUMBLE_1, 0x1530D0CULL, 19, 0x60, 9, 10, -1);
    } else if (site_ret == guest_addr(0x1530D0CULL)) {
        counter_branch(host, cpu, COUNTER_RUMBLE_1, g_counter_result[COUNTER_RUMBLE_1] < 0, 0x1530D20ULL);
    } else if (site_ret == guest_addr(0x1530D14ULL)) {
        counter_branch(host, cpu, COUNTER_RUMBLE_1, g_counter_result[COUNTER_RUMBLE_1] != 0, 0x1530D34ULL);
    } else if (site_ret == guest_addr(0x1530D84ULL)) {
        counter_op(host, cpu, COUNTER_RUMBLE_2, 0x1530D88ULL, 19, 0x78, 9, 10, -1);
    } else if (site_ret == guest_addr(0x1530D88ULL)) {
        counter_branch(host, cpu, COUNTER_RUMBLE_2, g_counter_result[COUNTER_RUMBLE_2] < 0, 0x1530D9CULL);
    } else if (site_ret == guest_addr(0x1530D90ULL)) {
        counter_branch(host, cpu, COUNTER_RUMBLE_2, g_counter_result[COUNTER_RUMBLE_2] != 0, 0x1530DB0ULL);
    } else if (site_ret == guest_addr(0x1530E00ULL)) {
        counter_op(host, cpu, COUNTER_RUMBLE_3, 0x1530E04ULL, 19, 0x90, 9, 10, -1);
    } else if (site_ret == guest_addr(0x1530E04ULL)) {
        counter_branch(host, cpu, COUNTER_RUMBLE_3, g_counter_result[COUNTER_RUMBLE_3] < 0, 0x1530E14ULL);
    } else if (site_ret == guest_addr(0x1530E0CULL)) {
        counter_branch(host, cpu, COUNTER_RUMBLE_3, g_counter_result[COUNTER_RUMBLE_3] != 0, 0x1530E34ULL);
    } else if (site_ret == guest_addr(0x15572FCULL)) {
        uint64_t sp = host->reg(cpu, 31);
        uint32_t w8 = (uint32_t)host->reg(cpu, 8);
        int handheld = w8 == 720u;
        g_rendered_handheld = handheld;
        if (g_aspect <= 0.0f) {
            wr32(cpu, sp + 0x60, w8);
        } else {
            uint32_t dw, dh, aw, ah;
            aspect_dims(0, &dw, &dh);
            aspect_dims(handheld, &aw, &ah);
            host->set_reg(cpu, 23, dw);
            host->set_reg(cpu, 27, dh);
            wr32(cpu, sp + 0x58, aw);
            wr32(cpu, sp + 0x60, ah);
        }
    } else if (site_ret == guest_addr(0x0FFA9D4ULL)) {
        uint32_t w26 = (uint32_t)host->reg(cpu, 26);
        int handheld = w26 != 0u;
        g_rendered_handheld = handheld;
        if (g_aspect <= 0.0f) {
            host->set_reg(cpu, 25, (uint32_t)(w26 == 0u ? host->reg(cpu, 8) : host->reg(cpu, 9)));
        } else {
            uint32_t w, h;
            aspect_dims(handheld, &w, &h);
            host->set_reg(cpu, 27, w);
            host->set_reg(cpu, 25, h);
        }
    } else if (site_ret == guest_addr(0x1002630ULL)) {
        uint64_t base = host->reg(cpu, 9);
        wr32(cpu, base + 0xb0, (uint32_t)host->reg(cpu, 21));
        apply_ui_ortho(cpu, base);
    }
    /* 0x119d2b0 is a bare RET, so the original code returns to site+4. */
    host->run_original(cpu);
}

static void gfx_setup(const SnxHookHost* host, SnxHookCpu* cpu) {
    double scale = aspect_mem_scale();
    uint64_t object = host->reg(cpu, 0);
    if (scale > 1.001 && object) {
        uint64_t heap = rd64(cpu, object + 0x88);
        uint64_t grown = ((uint64_t)((double)heap * scale) + 0x1fffffULL) & ~0x1fffffULL;
        host->write(cpu, object + 0x88, &grown, sizeof grown);
        if (!g_logged_gfx) {
            host->log(SNX_HOOK_LOG_INFO, "origins_tuning: graphics heap grown for aspect %.4f", g_aspect);
            g_logged_gfx = 1;
        }
    }
    host->run_original(cpu);
    if (g_aspect > 0.0f) {
        uint64_t device = rd64(cpu, guest_addr(SB_GRAPHICS_DEVICE_PTR_OFF));
        if (device) {
            uint32_t w, h;
            aspect_dims(0, &w, &h);
            wr32(cpu, device + 0x8F4ULL, w);
            wr32(cpu, device + 0x8F8ULL, h);
            wr32(cpu, device + 0x5FB0ULL, w);
            wr32(cpu, device + 0x5FB4ULL, h);
            if (!g_logged_device) {
                host->log(SNX_HOOK_LOG_INFO,
                          "origins_tuning: graphics device %llx window size set to %ux%u",
                          (unsigned long long)device, w, h);
                g_logged_device = 1;
            }
        }
    }
}

static void rt_pool_init(const SnxHookHost* host, SnxHookCpu* cpu) {
    if (g_aspect > 0.0f) {
        int handheld = (uint32_t)host->reg(cpu, 1) == 720u;
        uint32_t w, h;
        aspect_dims(handheld, &w, &h);
        host->set_reg(cpu, 0, w);
        host->set_reg(cpu, 1, h);
    }
    host->run_original(cpu);
}

static void rt_targets_init(const SnxHookHost* host, SnxHookCpu* cpu) {
    if (g_aspect > 0.0f) {
        int handheld = (uint32_t)host->reg(cpu, 1) == 720u;
        uint32_t w, h;
        aspect_dims(handheld, &w, &h);
        host->set_reg(cpu, 0, w);
        host->set_reg(cpu, 1, h);
    }
    host->run_original(cpu);
}

static void cam_proj(const SnxHookHost* host, SnxHookCpu* cpu) {
    uint64_t outer = host->reg(cpu, 0);
    float a = rendered_aspect();
    uint64_t cam = (a > 0.0f && outer) ? rd64(cpu, outer) : 0;
    uint32_t saved_fov = 0;
    int restore = 0;
    if (cam) {
        float current = rdf32(cpu, cam + 0x278);
        if ((current > 16.0f / 9.0f - 0.08f && current < 16.0f / 9.0f + 0.08f) ||
            (current > a - 0.08f && current < a + 0.08f)) {
            if (current > a + 1e-4f || current < a - 1e-4f) {
                wrf32(cpu, cam + 0x278, a);
                wr32(cpu, cam + 0x28c, 1);
            }
            if (a < 16.0f / 9.0f) {
                float fov = rdf32(cpu, cam + 0x27c);
                saved_fov = rd32(cpu, cam + 0x27c);
                if (fov > 0.01f && fov < 2.8f) {
                    double t = approximate_tan((double)fov * 0.5) * (16.0 / 9.0) / (double)a;
                    float next = (float)(2.0 * approximate_atan(t));
                    if (next > 2.95f) next = 2.95f;
                    wrf32(cpu, cam + 0x27c, next);
                    wr32(cpu, cam + 0x28c, 1);
                    restore = 1;
                }
            }
        }
    }
    host->run_original(cpu);
    if (restore) wr32(cpu, cam + 0x27c, saved_fov);
}

static const SnxHookCpuHook k_hooks[] = {
    {0x146F1B4ULL, "Origins 60 FPS frame clock", frame_clock},
    {0x15835E0ULL, "Origins main pass signal", main_pass},
    {0x15555E4ULL, "Origins graphics setup for wide aspect", gfx_setup},
    {0x1049220ULL, "Origins render-target pool wide aspect", rt_pool_init},
    {0x1049350ULL, "Origins render targets wide aspect", rt_targets_init},
    {0x152840CULL, "Origins camera projection wide aspect", cam_proj},
    {SB_WIDE_DISPATCH_OFF, "Origins in-function widescreen dispatcher", wide_site_dispatch},
};

static const SnxHookModule k_module = {
    .abi_major = SNX_HOOK_ABI_MAJOR,
    .abi_minor = SNX_HOOK_ABI_MINOR,
    .name = "origins_tuning",
    .what = "experimental Origins 60 FPS clock with optional 60 FPS cutscenes and widescreen entry hooks",
    .title = ORIGINS_TITLE,
    .build_id = ORIGINS_MAIN_BUILD_ID,
    .cpu_hooks = k_hooks,
    .ncpu_hooks = (uint32_t)(sizeof k_hooks / sizeof k_hooks[0]),
};

SNX_HOOK_EXPORT const SnxHookModule* snx_hook_module(const SnxHookHost* host) {
    if (!host || host->abi_major != SNX_HOOK_ABI_MAJOR || host->size < sizeof(SnxHookHost)) return NULL;
    g_host = host;
    g_main_base = host->module_base ? host->module_base(NULL) : 0;
    char text[64];
    if (host->setting && host->setting("frame_rate", text, sizeof text)) {
        if ((int)strtol(text, NULL, 10) == 2) {
            g_target_fps = 60;
            const char* target = getenv("SB_FRAME_RATE");
            if (!target || !*target) target = getenv("RECOMPS_TARGET_FPS");
            if (target && *target) {
                int value = atoi(target);
                if (value < 60) value = 60;
                if (value > 960) value = 960;
                g_target_fps = value;
            }
            g_fps_uncap = g_target_fps > 60;
        } else {
            g_target_fps = 30;
            g_fps_uncap = 0;
        }
    }
    if (host->setting && host->setting("aspect_ratio", text, sizeof text)) {
        double value = strtod(text, NULL);
        if (value > 0.25 && value < 8.0 && !(value > 1.772 && value < 1.782)) g_aspect = (float)value;
    }
    const char* cutscene_fps = getenv("SB_CUTSCENE_FPS");
    g_cutscene_fps = cutscene_fps && atoi(cutscene_fps) == 60 ? 60 : 30;
    if (host->log && host->setting) {
        host->log(SNX_HOOK_LOG_INFO,
                  "origins_tuning configured: main base=%llx, target=%d fps, cutscene=%d fps, uncap=%d, aspect=%.4f",
                  (unsigned long long)g_main_base, g_target_fps, g_cutscene_fps, g_fps_uncap, g_aspect);
    }
    return &k_module;
}
