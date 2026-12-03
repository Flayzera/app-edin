<script setup lang="ts">
import { computed, ref } from 'vue'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'
import { useBarStore } from '../stores/bar'
import { nameKey } from '../phone'

const model = defineModel<string>({ required: true })
const props = withDefaults(defineProps<{ placeholder?: string }>(), { placeholder: 'Quem pagou' })

const bar = useBarStore()
const picker = ref<{ hide: () => void } | null>(null)
const creating = ref(false)
const draftName = ref('')
const draftPhone = ref('')

const options = computed(() => {
  const seen = new Set<string>()
  const rows: { label: string; value: string }[] = []
  const add = (name: string) => {
    const key = nameKey(name)
    if (!key || seen.has(key)) return
    seen.add(key)
    rows.push({ label: name.trim(), value: name.trim() })
  }
  for (const customer of bar.customers) add(customer.name)
  for (const person of bar.debtPeople) add(person.name)
  if (model.value) add(model.value)
  rows.sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'))
  return rows
})

const selected = computed({
  get: () => model.value || null,
  set: (value: string | null) => {
    model.value = value ?? ''
  },
})

function startNew() {
  picker.value?.hide()
  creating.value = true
  draftName.value = ''
  draftPhone.value = ''
}

function cancelNew() {
  creating.value = false
  draftName.value = ''
  draftPhone.value = ''
}

async function add() {
  const name = await bar.saveCustomer(draftName.value, draftPhone.value)
  if (!name) return
  model.value = name
  creating.value = false
  draftName.value = ''
  draftPhone.value = ''
}
</script>

<template>
  <div class="stack">
    <Select
      v-if="!creating"
      ref="picker"
      v-model="selected"
      :options="options"
      optionLabel="label"
      optionValue="value"
      :placeholder="props.placeholder"
      emptyMessage="Nenhum cliente ainda"
      emptyFilterMessage="Nenhum cliente com esse nome"
      filter
      filterPlaceholder="Buscar cliente"
      fluid
    >
      <template #footer>
        <div class="select-footer">
          <Button type="button" label="Novo cliente" icon="pi pi-plus" text fluid @mousedown.prevent @click="startNew" />
        </div>
      </template>
    </Select>
    <form v-else class="stack new-customer" @submit.prevent="add">
      <p class="section-label">Novo cliente</p>
      <InputText v-model="draftName" maxlength="40" placeholder="Nome" aria-label="Nome do cliente" autocomplete="name" />
      <InputText v-model="draftPhone" maxlength="16" inputmode="tel" placeholder="WhatsApp" aria-label="WhatsApp" autocomplete="tel" />
      <p class="hint">O WhatsApp é opcional. Serve para cobrar depois.</p>
      <div class="actions">
        <Button type="button" label="Cancelar" severity="secondary" outlined @click="cancelNew" />
        <Button type="submit" label="Salvar" :disabled="bar.busy" />
      </div>
    </form>
  </div>
</template>
