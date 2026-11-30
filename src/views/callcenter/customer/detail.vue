<template>
  <div class="customer-detail-workspace">
    <CallCenterBusinessDetail
      presentation="page"
      business-type="CUSTOMER"
      :business-id="customerId"
    />
  </div>
</template>

<script setup name="CustomerDetailWorkspace" lang="ts">
import CallCenterBusinessDetail from '@/components/CallCenterBusinessDetail/index.vue';

const route = useRoute();
const customerId = computed(() => {
  const raw = route.params.customerId;
  return Array.isArray(raw) ? String(raw[0] || '') : String(raw || '');
});
</script>

<style scoped lang="scss">
.customer-detail-workspace {
  min-height: calc(100vh - 120px);
  padding: 8px;
}
</style>
