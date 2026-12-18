import type { ComponentType, ReactNode } from 'react'
import { cn } from 'cn'

import type { Header as HeaderType } from '@pravahaone/payload-content/types'

import { Media } from '../media/media'
import { NavIcon } from './nav-icon'
import { PanelLink } from './panel-link'

type Panel = NonNullable<NonNullable<HeaderType['navItems']>[number]['panel']>
export type PanelGroups = NonNullable<Panel['groups']>

/**
 * What a layout is handed: the groups as the editor wrote them, and the
 * widget already drawn: a layout places it and never asks what it is. The
 * heading, intro and call to action are the panel's own and drawn around the
 * layout.
 */
export type PanelLayoutProps = {
  groups: PanelGroups
  widget: ReactNode
}

/**
 * How a preset is drawn. A site hands its own to `SiteHeader` as
 * `panelLayouts`, from a file that says `'use client'`: the panel is a
 * client component, and a component reference crosses the boundary only
 * from one. These defaults need no directive, since the panel imports them.
 */
export type PanelLayoutComponent = ComponentType<PanelLayoutProps>

/**
 * The link of a row, with the same hover as every row: the text flips with
 * the background (`--accent` is the brand color in this palette; see the
 * contrast note in the described rows).
 */
const ROW =
  'group/row hover:bg-accent hover:text-accent-foreground focus-visible:ring-ring rounded-md no-underline transition-colors focus-visible:ring-2 focus-visible:outline-none'

const columnsClass = (columns: number) =>
  cn(
    'grid gap-x-8 gap-y-6',
    columns >= 4 && 'grid-cols-4',
    columns === 3 && 'grid-cols-3',
    columns === 2 && 'grid-cols-2',
    columns <= 1 && 'grid-cols-1',
  )

/**
 * A column's label: styled, not a heading, since a panel must not add to the
 * page's outline.
 */
const GroupLabel = ({ label }: { label?: null | string }) =>
  label ? (
    <p className="mb-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
      {label}
    </p>
  ) : null

/**
 * Columns of rows, with the widget in a fixed track beside them where there is
 * one.
 */
const Columns = ({
  children,
  columns,
  widget,
}: {
  children: ReactNode
  columns: number
  widget: ReactNode
}) => (
  <div
    className={cn(
      'grid gap-x-8 gap-y-6',
      widget && 'grid-cols-[minmax(0,1fr)_16rem]',
    )}
  >
    <div className={columnsClass(columns)}>{children}</div>
    {widget}
  </div>
)

/**
 * Rows with an icon, a title and one line: the mega menu's usual unit, and
 * `feature` with its widget.
 */
export function DescribedLayout({ groups, widget }: PanelLayoutProps) {
  return (
    <Columns columns={Math.min(groups.length, 4)} widget={widget}>
      {groups.map((group, groupIndex) => (
        <div key={group.id ?? groupIndex}>
          <GroupLabel label={group.label} />
          <ul className="space-y-1">
            {group.items?.map((item, itemIndex) => (
              <li key={item.id ?? itemIndex}>
                <PanelLink
                  appearance="inline"
                  className={cn(ROW, 'flex items-start gap-3 p-2')}
                  newTab={item.link?.newTab}
                  reference={item.link?.reference}
                  type={item.link?.type}
                  url={item.link?.url}
                >
                  <NavIcon
                    className="mt-0.5 text-muted-foreground group-hover/row:text-accent-foreground"
                    icon={item.icon}
                    iconMedia={item.iconMedia}
                  />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium">
                      {item.link?.label}
                    </span>
                    {item.description ? (
                      <span className="mt-0.5 block text-xs text-muted-foreground group-hover/row:text-accent-foreground/80">
                        {item.description}
                      </span>
                    ) : null}
                  </span>
                </PanelLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </Columns>
  )
}

/** Plain columns of links, the simplest layout, for names that say enough. */
export function LinksLayout({ groups, widget }: PanelLayoutProps) {
  return (
    <Columns columns={Math.min(groups.length, 3)} widget={widget}>
      {groups.map((group, groupIndex) => (
        <div key={group.id ?? groupIndex}>
          <GroupLabel label={group.label} />
          <ul className="space-y-0.5">
            {group.items?.map((item, itemIndex) => (
              <li key={item.id ?? itemIndex}>
                <PanelLink
                  appearance="inline"
                  className={cn(ROW, 'block px-2 py-1.5 text-sm font-medium')}
                  newTab={item.link?.newTab}
                  reference={item.link?.reference}
                  type={item.link?.type}
                  url={item.link?.url}
                >
                  {item.link?.label}
                </PanelLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </Columns>
  )
}

/**
 * Two to four rich tiles in one row, each with its uploaded picture or its
 * icon, a title and one line: a location, a program, a person. One group;
 * a second, if an editor slips one past the rule, follows beneath.
 */
export function TilesLayout({ groups, widget }: PanelLayoutProps) {
  return (
    <Columns columns={1} widget={widget}>
      {groups.map((group, groupIndex) => {
        const tiles = group.items ?? []
        return (
          <div key={group.id ?? groupIndex}>
            <GroupLabel label={group.label} />
            <ul
              className={cn(
                'grid gap-4',
                tiles.length >= 4 && 'grid-cols-4',
                tiles.length === 3 && 'grid-cols-3',
                tiles.length <= 2 && 'grid-cols-2',
              )}
            >
              {tiles.map((item, itemIndex) => (
                <li key={item.id ?? itemIndex}>
                  <PanelLink
                    appearance="inline"
                    className={cn(
                      ROW,
                      'flex h-full flex-col items-stretch gap-2 p-2',
                    )}
                    newTab={item.link?.newTab}
                    reference={item.link?.reference}
                    type={item.link?.type}
                    url={item.link?.url}
                  >
                    {item.iconMedia && typeof item.iconMedia === 'object' ? (
                      <Media
                        className="overflow-hidden rounded-md"
                        imgClassName="aspect-[4/3] w-full object-cover"
                        resource={item.iconMedia}
                        size="16rem"
                      />
                    ) : (
                      <NavIcon
                        className="text-muted-foreground group-hover/row:text-accent-foreground"
                        icon={item.icon}
                      />
                    )}
                    <span className="min-w-0">
                      <span className="block text-sm font-medium">
                        {item.link?.label}
                      </span>
                      {item.description ? (
                        <span className="mt-0.5 block text-xs text-muted-foreground group-hover/row:text-accent-foreground/80">
                          {item.description}
                        </span>
                      ) : null}
                    </span>
                  </PanelLink>
                </li>
              ))}
            </ul>
          </div>
        )
      })}
    </Columns>
  )
}

/**
 * The module's own layouts by preset name; a site's own override or extend
 * them.
 */
export const DEFAULT_PANEL_LAYOUTS: Record<string, PanelLayoutComponent> = {
  described: DescribedLayout,
  feature: DescribedLayout,
  links: LinksLayout,
  tiles: TilesLayout,
}
