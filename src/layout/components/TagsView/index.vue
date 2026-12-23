<template>
  <div id="tags-view-container" class="tags-view-container">
    <scroll-pane ref="scrollPaneRef" class="tags-view-wrapper" @scroll="handleScroll">
      <router-link
        v-for="tag in visitedViews"
        :key="tag.path"
        :data-path="tag.path"
        :class="{ 'active': isActive(tag), 'has-icon': tagsIcon }"
        :to="{ path: tag.path ? tag.path : '', query: tag.query, fullPath: tag.fullPath ? tag.fullPath : '' }"
        class="tags-view-item"
        @keydown.shift.f10.prevent="openKeyboardMenu(tag, $event)"
        @click.middle="!isAffix(tag) ? closeSelectedTag(tag) : ''"
        @contextmenu.prevent="openMenu(tag, $event)"
      >
        <menu-icon v-if="tagsIcon && tag.meta && tag.meta.icon && tag.meta.icon !== '#'" :icon-class="tag.meta.icon"/>
        <span class="tags-view-item-title" :data-title="tag.title">{{ tag.title }}</span>
        <span v-if="!isAffix(tag)" role="button" tabindex="0" class="tag-close" :title="$t('navbar.closeTab')" :aria-label="$t('navbar.closeTab') + ' ' + tag.title"
          @keydown.enter.stop.prevent="closeSelectedTag(tag)" @keydown.space.stop.prevent="closeSelectedTag(tag)" @click.prevent.stop="closeSelectedTag(tag)">
          <close />
        </span>
      </router-link>
    </scroll-pane>
    <ul v-show="visible" @keydown.esc="closeMenu" :style="{ left: left + 'px', top: top + 'px' }" class="contextmenu">
      <li><button type="button" @click="refreshSelectedTag(selectedTag)"><refresh-right style="width: 1em; height: 1em" /> 刷新页面</button></li>
      <li v-if="!isAffix(selectedTag)"><button type="button" @click="closeSelectedTag(selectedTag)"><close style="width: 1em; height: 1em" /> 关闭当前</button></li>
      <li><button type="button" @click="closeOthersTags"><circle-close style="width: 1em; height: 1em" /> 关闭其他</button></li>
      <li v-if="!isFirstView()"><button type="button" @click="closeLeftTags"><back style="width: 1em; height: 1em" /> 关闭左侧</button></li>
      <li v-if="!isLastView()"><button type="button" @click="closeRightTags"><right style="width: 1em; height: 1em" /> 关闭右侧</button></li>
      <li><button type="button" @click="closeAllTags(selectedTag)"><circle-close style="width: 1em; height: 1em" /> 全部关闭</button></li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import ScrollPane from './ScrollPane.vue';
import { getNormalPath } from '@/utils/callnexus';
import { useSettingsStore } from '@/store/modules/settings';
import { usePermissionStore } from '@/store/modules/permission';
import { useTagsViewStore } from '@/store/modules/tagsView';
import { RouteRecordRaw, RouteLocationNormalized } from 'vue-router';

const visible = ref(false);
const top = ref(0);
const left = ref(0);
const selectedTag = ref<RouteLocationNormalized>();
const affixTags = ref<RouteLocationNormalized[]>([]);
const scrollPaneRef = ref<InstanceType<typeof ScrollPane>>();

const { proxy } = getCurrentInstance() as ComponentInternalInstance;
const route = useRoute();
const router = useRouter();

const visitedViews = computed(() => useTagsViewStore().getVisitedViews());
const routes = computed(() => usePermissionStore().getRoutes());
const tagsIcon = computed(() => useSettingsStore().tagsIcon)

watch(route, () => {
  addTags();
  moveToCurrentTag();
});
watch(visible, (value) => {
  if (value) {
    document.body.addEventListener('click', closeMenu);
  } else {
    document.body.removeEventListener('click', closeMenu);
  }
});

const isActive = (r: RouteLocationNormalized): boolean => {
  return r.path === route.path;
};
const isAffix = (tag: RouteLocationNormalized) => {
  return tag?.meta && tag?.meta?.affix;
};
const isFirstView = () => {
  try {
    return selectedTag.value.fullPath === '/index' || selectedTag.value.fullPath === visitedViews.value[1].fullPath;
  } catch (err) {
    return false;
  }
};
const isLastView = () => {
  try {
    return selectedTag.value.fullPath === visitedViews.value[visitedViews.value.length - 1].fullPath;
  } catch (err) {
    return false;
  }
};
const filterAffixTags = (routes: RouteRecordRaw[], basePath = '') => {
  let tags: RouteLocationNormalized[] = [];

  routes.forEach((route) => {
    if (route.meta && route.meta.affix) {
      const tagPath = getNormalPath(basePath + '/' + route.path);
      tags.push({
        hash: '',
        matched: [],
        params: undefined,
        query: undefined,
        redirectedFrom: undefined,
        fullPath: tagPath,
        path: tagPath,
        name: route.name as string,
        meta: { ...route.meta }
      });
    }
    if (route.children) {
      const tempTags = filterAffixTags(route.children, route.path);
      if (tempTags.length >= 1) {
        tags = [...tags, ...tempTags];
      }
    }
  });
  return tags;
};
const initTags = () => {
  const res = filterAffixTags(routes.value);
  affixTags.value = res;
  for (const tag of res) {
    // Must have tag name
    if (tag.name) {
      useTagsViewStore().addVisitedView(tag);
    }
  }
};
const addTags = () => {
  const { name } = route;
  if (route.query.title) {
    route.meta.title = route.query.title as string;
  }
  if (name) {
    useTagsViewStore().addView(route as any);
  }
};
const moveToCurrentTag = () => {
  nextTick(() => {
    for (const r of visitedViews.value) {
      if (r.path === route.path) {
        scrollPaneRef.value?.moveToTarget(r);
        // when query is different then update
        if (r.fullPath !== route.fullPath) {
          useTagsViewStore().updateVisitedView(route);
        }
      }
    }
  });
};
const refreshSelectedTag = (view: RouteLocationNormalized) => {
  proxy?.$tab.refreshPage(view);
  if (route.meta.link) {
    useTagsViewStore().delIframeView(route);
  }
};
const closeSelectedTag = (view: RouteLocationNormalized) => {
  proxy?.$tab.closePage(view).then(({ visitedViews }: any) => {
    if (isActive(view)) {
      toLastView(visitedViews, view);
    }
  });
};
const closeRightTags = () => {
  proxy?.$tab.closeRightPage(selectedTag.value).then((visitedViews: RouteLocationNormalized[]) => {
    if (!visitedViews.find((i: RouteLocationNormalized) => i.fullPath === route.fullPath)) {
      toLastView(visitedViews);
    }
  });
};
const closeLeftTags = () => {
  proxy?.$tab.closeLeftPage(selectedTag.value).then((visitedViews: RouteLocationNormalized[]) => {
    if (!visitedViews.find((i: RouteLocationNormalized) => i.fullPath === route.fullPath)) {
      toLastView(visitedViews);
    }
  });
};
const closeOthersTags = () => {
  router.push(selectedTag.value).catch(() => {});
  proxy?.$tab.closeOtherPage(selectedTag.value).then(() => {
    moveToCurrentTag();
  });
};
const closeAllTags = (view: RouteLocationNormalized) => {
  proxy?.$tab.closeAllPage().then(({ visitedViews }) => {
    if (affixTags.value.some((tag) => tag.path === route.path)) {
      return;
    }
    toLastView(visitedViews, view);
  });
};
const toLastView = (visitedViews: RouteLocationNormalized[], view?: RouteLocationNormalized) => {
  const latestView = visitedViews.slice(-1)[0];
  if (latestView) {
    router.push(latestView.fullPath as string);
  } else {
    // now the default is to redirect to the home page if there is no tags-view,
    // you can adjust it according to your needs.
    if (view?.name === 'Dashboard') {
      // to reload home page
      router.replace({ path: '/redirect' + view?.fullPath });
    } else {
      router.push('/');
    }
  }
};
const openKeyboardMenu = (tag: RouteLocationNormalized, e: KeyboardEvent) => {
  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
  openMenu(tag, new MouseEvent('contextmenu', {clientX:rect.left, clientY:rect.bottom}));
  nextTick(() => proxy?.$el.querySelector('.contextmenu button')?.focus());
};
const openMenu = (tag: RouteLocationNormalized, e: MouseEvent) => {
  const rect = proxy?.$el.getBoundingClientRect();
  left.value = Math.max(0,Math.min(rect.width - 130, e.clientX - rect.left));
  top.value = e.clientY - rect.top;
  selectedTag.value = tag;
  visible.value = true;
};
onBeforeUnmount(() => document.body.removeEventListener('click', closeMenu));
const closeMenu = () => {
  visible.value = false;
};
const handleScroll = () => {
  closeMenu();
};

onMounted(() => {
  initTags();
  addTags();
});
</script>

<style lang="scss" scoped>
.tags-view-container {
  position:relative;
  height:38px;
  padding:0 20px;
  background:var(--nav-tags);
  box-shadow:inset 0 -1px var(--nav-border);
}
.tags-view-item {
  display:inline-flex;align-items:center;position:relative;flex:none;
  height:38px;padding:0 14px;gap:8px;line-height:1;
  font-size:14px;font-weight:400;color:var(--nav-muted);
  transition:color .18s,background-color .18s;
  &:hover {color:var(--nav-blue);background:color-mix(in srgb,var(--nav-blue) 4%,transparent)}
  &.active {color:var(--nav-blue);font-weight:500;}
  &::after {content:'';position:absolute;inset:auto 0 0;height:2px;background:currentColor;opacity:0;transition:opacity .18s}
  &.active::after {opacity:1}
}
.tags-view-item-title::after{content:attr(data-title);display:block;visibility:hidden;font-weight:500;height:0;}
.tag-close {
 display:grid;place-items:center;width:20px;height:20px;border-radius:5px;color:var(--nav-placeholder);
 transition:background-color .18s,color .18s;
 svg{width:13px;height:13px}
 &:hover{background:var(--el-fill-color-darker);color:var(--nav-text)}
}
.contextmenu {
 position:absolute;z-index:3000;margin:0;padding:6px 0;list-style:none;
 background:var(--el-bg-color);border:1px solid var(--nav-line);border-radius:8px;box-shadow:var(--app-shadow-md);
 button {display:flex;align-items:center;gap:7px;width:100%;padding:7px 16px;border:0;font-size:13px;color:var(--nav-text);background:none;cursor:pointer;}
 button:hover{background:var(--nav-hover)}
}
@media(max-width:767px){.tags-view-container{padding-inline:6px}.tags-view-item{padding-inline:10px}}
</style>
