import { render, screen, waitFor, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BrowserRouter } from 'react-router-dom'
import { I18nextProvider } from 'react-i18next'
import i18n from '../../src/i18n'
import { LanguageSwitcher } from '../../src/components/LanguageSwitcher'

const renderWithProviders = async (ui: React.ReactElement) => {
  let result: ReturnType<typeof render>
  await act(async () => {
    result = render(
      <I18nextProvider i18n={i18n}>
        <BrowserRouter>
          {ui}
        </BrowserRouter>
      </I18nextProvider>
    )
  })
  return result!
}

describe('LanguageSwitcher Component', () => {
  beforeAll(async () => {
    await i18n.init()
  })

  beforeEach(() => {
    localStorage.clear()
  })

  afterEach(async () => {
    localStorage.clear()
    await i18n.changeLanguage('ar')
  })

  it('initial render shows "English" when Arabic is active', async () => {
    await renderWithProviders(<LanguageSwitcher />)
    expect(screen.getByRole('button')).toHaveTextContent('English')
  })

  it('clicking button changes text to Arabic and updates dir to ltr', async () => {
    const user = userEvent.setup()
    await renderWithProviders(<LanguageSwitcher />)
    const button = screen.getByRole('button')

    await user.click(button)

    await waitFor(() => {
      expect(button).toHaveTextContent('العربية')
      expect(document.documentElement.dir).toBe('ltr')
      expect(document.documentElement.lang).toBe('en')
    })
  })

  it('clicking button twice returns to original state (Arabic RTL)', async () => {
    const user = userEvent.setup()
    await renderWithProviders(<LanguageSwitcher />)
    const button = screen.getByRole('button')

    await user.click(button)
    await waitFor(() => {
      expect(button).toHaveTextContent('العربية')
      expect(document.documentElement.dir).toBe('ltr')
    })

    await user.click(button)
    await waitFor(() => {
      expect(button).toHaveTextContent('English')
      expect(document.documentElement.dir).toBe('rtl')
      expect(document.documentElement.lang).toBe('ar')
    })
  })

  it('button meets 44x44px tap target minimum', async () => {
    await renderWithProviders(<LanguageSwitcher />)
    const button = screen.getByRole('button')

    expect(button).toHaveClass('min-w-[44px]', 'min-h-[44px]')
  })
})
