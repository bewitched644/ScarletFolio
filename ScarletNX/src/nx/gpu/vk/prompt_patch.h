/* SPDX-License-Identifier: GPL-3.0-or-later
   Adapted from Storybook 0.1.6 runtime/prompts.h for ScarletNX. */
#ifndef SNX_VK_PROMPT_PATCH_H
#define SNX_VK_PROMPT_PATCH_H
#include <stddef.h>
#include <stdint.h>

int prompts_identify(int nvn_format, int w, int h, int levels, int layers, size_t data_size,
                     const uint8_t* swizzled);
uint64_t prompts_state_key(int atlas_id);
int prompts_needs_rgba_patch(int atlas_id);
void prompts_patch(int atlas_id, uint8_t* linear_rgba, int w, int h, int nvn_format);
int prompts_active_family(void);

#endif
