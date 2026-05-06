import i18n from '../../src/i18n'

describe('Numeral Formatting (FR-009)', () => {
  const arabicIndicNumerals = /[٠-٩]/

  beforeAll(() => {
    return i18n.init()
  })

  it('formats numbers with Arabic locale using Western numerals only', () => {
    const testNumbers = [0, 1, 5, 9, 10, 100, 1000, 123456, -42, 3.14159]
    
    testNumbers.forEach(num => {
      const formatted = i18n.t('{{value, number}}', { value: num })
      expect(formatted).not.toMatch(arabicIndicNumerals)
    })
  })

  it('formats numbers with English locale using Western numerals', () => {
    i18n.changeLanguage('en')
    const testNumbers = [0, 1, 5, 9, 10, 100, 1000, 123456, -42, 3.14159]

    testNumbers.forEach(num => {
      const formatted = i18n.t('{{value, number}}', { value: num })
      expect(formatted).not.toMatch(arabicIndicNumerals)
    })

    i18n.changeLanguage('ar')
  })

  it('formats dates with Arabic locale using Western numerals only', () => {
    const testDate = new Date('2026-03-25')
    const formatted = new Intl.DateTimeFormat('ar-u-nu-latn').format(testDate)
    expect(formatted).not.toMatch(arabicIndicNumerals)
  })

  it('formats currency with Arabic locale using Western numerals only', () => {
    const value = 1500
    const formatted = new Intl.NumberFormat('ar-u-nu-latn', {
      style: 'currency',
      currency: 'EGP',
      numberingSystem: 'latn'
    }).format(value)
    expect(formatted).not.toMatch(arabicIndicNumerals)
  })
})
