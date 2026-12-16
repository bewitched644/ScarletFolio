/* SPDX-License-Identifier: GPL-3.0-or-later
 * Portions adapted from Storybook 0.1.6 games/storybook/runtime/game_shim_eh.c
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

static const SnxHookHost* g_host;
static uint64_t g_main_base;
static float g_aspect;
static int g_target_fps = 30;
static int g_one_pass;
static int g_fps_forced;
static int g_half;
static int g_was_fixed;
static float g_owed;
static int g_logged_clock;
static int g_logged_aspect;
static int g_logged_gfx;
static int g_logged_device;
static int g_clock_debug;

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
    g_fps_forced = g_target_fps >= 60 && cutscene_fixed;
    g_one_pass = g_fps_forced;

    int mode = load_fixed ? 2 : cutscene_fixed ? (g_fps_forced ? 3 : 1) : fixed ? 4 : 0;
    if (mode != last_mode && !g_logged_clock) {
        host->log(SNX_HOOK_LOG_INFO, "origins_tuning: FPS clock mode=%d, target=%d fps", mode, g_target_fps);
        g_logged_clock = 1;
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
        float even = g_one_pass ? 0.5f : 1.0f;
        float due = (ms > 0.0f && ms == ms) ? ms / (1000.0f / 30.0f) : even;
        if (!g_was_fixed || (flags & 0x4001u)) {
            g_owed = 0.0f;
            due = even;
        }
        float k = scene_step(&g_owed, due, even);
        v *= g_one_pass ? (2.0f * k) : k;
        wrf32(cpu, obj + 272, v);
    }
    g_was_fixed = cutscene_fixed;
}

static void apply_ui_ortho(SnxHookCpu* cpu, uint64_t base) {
    if (g_aspect <= 0.0f) return;
    if (!base) return;
    uint32_t dw = 0, dh = 0;
    aspect_dims(0, &dw, &dh);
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

static void wide_site_dispatch(const SnxHookHost* host, SnxHookCpu* cpu) {
    uint64_t site_ret = host->reg(cpu, 30);
    if (site_ret == guest_addr(0x15572FCULL)) {
        uint64_t sp = host->reg(cpu, 31);
        uint32_t w8 = (uint32_t)host->reg(cpu, 8);
        if (g_aspect <= 0.0f) {
            wr32(cpu, sp + 0x60, w8);
        } else {
            int handheld = w8 == 720u;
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
        if (g_aspect <= 0.0f) {
            host->set_reg(cpu, 25, (uint32_t)(w26 == 0u ? host->reg(cpu, 8) : host->reg(cpu, 9)));
        } else {
            uint32_t w, h;
            aspect_dims(w26 != 0u, &w, &h);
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
    uint64_t cam = (g_aspect > 0.0f && outer) ? rd64(cpu, outer) : 0;
    uint32_t saved_fov = 0;
    int restore = 0;
    if (cam) {
        float current = rdf32(cpu, cam + 0x278);
        float a = g_aspect;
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
    .what = "experimental Origins 60 FPS clock and widescreen entry hooks",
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
        g_target_fps = (int)strtol(text, NULL, 10) == 2 ? 60 : 30;
    }
    if (host->setting && host->setting("aspect_ratio", text, sizeof text)) {
        double value = strtod(text, NULL);
        if (value > 0.25 && value < 8.0 && !(value > 1.772 && value < 1.782)) g_aspect = (float)value;
    }
    if (host->log && host->setting) {
        host->log(SNX_HOOK_LOG_INFO, "origins_tuning configured: main base=%llx, target=%d fps, aspect=%.4f",
                  (unsigned long long)g_main_base, g_target_fps, g_aspect);
    }
    return &k_module;
}
