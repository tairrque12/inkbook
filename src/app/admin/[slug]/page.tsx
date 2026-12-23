import { cookies } from 'next/headers'
import { notFound } from 'next/navigation'
import { getArtist } from '@/lib/mock-artists'
import { verifySessionToken, cookieName } from '@/lib/admin-auth'
import { Wordmark } from '@/app/SiteChrome'
import { LoginForm } from './LoginForm'
import { AdminDashboard } from './AdminDashboard'

export default async function AdminPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const artist = getArtist(slug)
  if (!artist) notFound()

  const jar = await cookies()
  const token = jar.get(cookieName(slug))?.value ?? ''
  const authenticated = await verifySessionToken(token, slug)

  return (
    <div className="min-h-screen">
      <header className="border-b-2 border-ink">
        <div className="mx-auto flex h-16 max-w-[1180px] items-center px-4 sm:px-8">
          <Wordmark />
        </div>
      </header>
      <main>
        {authenticated ? (
          <AdminDashboard slug={slug} artistName={artist.name} pricing={artist.pricing} />
        ) : (
          <LoginForm slug={slug} />
        )}
      </main>
    </div>
  )
}
