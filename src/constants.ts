// const API_URL = "http://localhost:8787"
export const API_URL = "https://my-app.preraku.workers.dev"

const getOrdinal = (n: number): string => {
    const mod100 = n % 100
    if (mod100 >= 11 && mod100 <= 13) return `${n}th`
    switch (n % 10) {
        case 1:
            return `${n}st`
        case 2:
            return `${n}nd`
        case 3:
            return `${n}rd`
        default:
            return `${n}th`
    }
}

export const getCeremonyEdition = (year: string): string => {
    const numericYear = Number(year)
    if (!Number.isFinite(numericYear) || numericYear < 1929) {
        return `${year} Academy Awards`
    }
    const edition = numericYear - 1928
    return `${getOrdinal(edition)} Academy Awards`
}
