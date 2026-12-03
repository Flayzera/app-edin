<script setup lang="ts">
import { ref, watch } from 'vue'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import { useBarStore } from '../stores/bar'
import { formatCents, formatDateTime, lateDays } from '../money'
import { chargeLink, formatPhone } from '../phone'
import type { Debt } from '../types'

const props = defineProps<{
  person: { key: string; name: string; cents: number; debts: Debt[] } | null
}>()
const emit = defineEmits<{ close: [] }>()

const bar = useBarStore()
const phoneText = ref('')
const replacing = ref(false)

watch(
  () => props.person?.key,
  () => {
    phoneText.value = ''
    replacing.value = false
  },
)

function lines(detail: string) {
  if (!detail || detail === 'Valor') return detail ? [detail] : []
  return detail.split(', ').filter(Boolean)
}

function late(debts: Debt[]) {
  return debts.reduce((max, debt) => Math.max(max, lateDays(debt.createdAt)), 0)
}

async function savePhone() {
  if (!props.person) return
  const ok = await bar.setCustomerPhone(props.person.name, phoneText.value)
  if (!ok) return
  phoneText.value = ''
  replacing.value = false
}
</script>

<template>
  <Dialog
    :visible="person !== null"
    modal
    :header="person?.name ?? ''"
    :style="{ width: 'min(32rem, calc(100vw - 2rem))' }"
    @update:visible="(open: boolean) => { if (!open) emit('close') }"
  >
    <div v-if="person" class="debt-detail">
      <div class="debt-detail-total">
        <div>
          <p class="movement">{{ person.debts.length === 1 ? '1 conta em aberto' : `${person.debts.length} contas em aberto` }}</p>
          <p v-if="late(person.debts)" class="movement late-mark">A mais antiga está há {{ late(person.debts) }} dias</p>
        </div>
        <strong>{{ formatCents(person.cents) }}</strong>
      </div>

      <section class="debt-phone">
        <p class="section-label">WhatsApp</p>
        <template v-if="bar.phoneFor(person.name) && !replacing">
          <div class="row-between">
            <strong>{{ formatPhone(bar.phoneFor(person.name)) }}</strong>
            <a
              class="whatsapp-charge"
              :href="chargeLink(bar.phoneFor(person.name), person.cents)"
              target="_blank"
              rel="noopener noreferrer"
            >
              <i class="pi pi-whatsapp" aria-hidden="true" />
              Cobrar
            </a>
          </div>
          <Button type="button" label="Trocar número" severity="secondary" text @click="replacing = true" />
        </template>
        <form v-else class="debt-phone-form" @submit.prevent="savePhone">
          <InputText
            v-model="phoneText"
            maxlength="16"
            inputmode="tel"
            autocomplete="tel"
            placeholder="11999998888"
            aria-label="WhatsApp"
          />
          <div class="actions">
            <Button v-if="replacing" type="button" label="Cancelar" severity="secondary" outlined @click="replacing = false" />
            <Button type="submit" label="Salvar número" :disabled="bar.busy || phoneText.trim().length === 0" />
          </div>
          <p class="hint">{{ replacing ? 'O número antigo deixa de receber a cobrança.' : 'DDD e número. Ex.: 11999998888' }}</p>
        </form>
      </section>

      <section>
        <p class="section-label">Contas</p>
        <div v-for="debt in person.debts" :key="debt.id" class="debt-line">
          <div>
            <strong>{{ formatCents(debt.remainingCents) }}</strong>
            <span v-if="debt.remainingCents !== debt.originalCents" class="muted"> de {{ formatCents(debt.originalCents) }}</span>
            <p class="movement">
              {{ debt.tableName }} · {{ formatDateTime(debt.createdAt) }}
              <span v-if="lateDays(debt.createdAt)" class="late-mark"> · há {{ lateDays(debt.createdAt) }} dias</span>
            </p>
            <p v-for="line in lines(debt.detail)" :key="line" class="hint">{{ line }}</p>
          </div>
        </div>
      </section>
    </div>
  </Dialog>
</template>
