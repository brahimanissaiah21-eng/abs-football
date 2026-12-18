import { useI18n } from '../i18n'
import { Empty, PageHeader } from '../ui'

// Honest placeholder: no fake data, no dead buttons. Replaced module by module in later phases.
export default function ComingSoon({ module }: { module: string }) {
  const { t } = useI18n()
  return (
    <>
      <PageHeader title={t(`nav_${module}`)} />
      <Empty title={t('soonTitle')} hint={t('soonBody')} />
    </>
  )
}
