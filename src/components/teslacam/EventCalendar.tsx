'use client';

import { useState, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { 
  IconChevronLeft, 
  IconChevronRight, 
  IconLoader2,
  IconAlertTriangle,
  IconRobot,
  IconHandStop,
  IconRotate,
  IconBolt,
  IconRoad,
  IconParking,
} from '@tabler/icons-react';
import { cn } from '@/lib/utils';
import type { TeslaCamEvent, EventBadge } from '@/types/telemetry';
import { ALL_BADGE_TYPES } from '@/types/telemetry';

interface EventCalendarProps {
  events: TeslaCamEvent[];
  selectedEvent: TeslaCamEvent | null;
  onSelectEvent: (event: TeslaCamEvent) => void;
  classifications: Map<string, EventBadge[]>;
}

const MONTH_NAMES = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

// Badge type icons and descriptions
const BADGE_CONFIG: Record<string, { icon: React.ReactNode; description: string }> = {
  'Sentry': { 
    icon: <IconAlertTriangle className="h-4 w-4" />, 
    description: 'Sentry mode event - vehicle was parked' 
  },
  'Autopilot': { 
    icon: <IconRobot className="h-4 w-4" />, 
    description: 'Autopilot was active during this clip' 
  },
  'Hard Brake': { 
    icon: <IconHandStop className="h-4 w-4" />, 
    description: 'Hard braking detected (>0.35G deceleration)' 
  },
  'Sharp Turn': { 
    icon: <IconRotate className="h-4 w-4" />, 
    description: 'Sharp turn detected (>0.35G lateral)' 
  },
  'Acceleration': { 
    icon: <IconBolt className="h-4 w-4" />, 
    description: 'Quick acceleration detected' 
  },
  'Highway': { 
    icon: <IconRoad className="h-4 w-4" />, 
    description: 'Highway driving (>55 mph)' 
  },
  'Parking': { 
    icon: <IconParking className="h-4 w-4" />, 
    description: 'Parking maneuver with reverse gear' 
  },
};

export function EventCalendar({
  events,
  selectedEvent,
  onSelectEvent,
  classifications,
}: EventCalendarProps) {
  const [currentMonth, setCurrentMonth] = useState(() => {
    if (events.length > 0) {
      const latestTimestamp = events[0].timestamp;
      const [y, m] = latestTimestamp.split('_')[0].split('-').map(Number);
      return new Date(y, m - 1, 1);
    }
    return new Date();
  });
  
  const [selectedDate, setSelectedDate] = useState<string | null>(() => {
    if (events.length > 0) {
      return events[0].timestamp.split('_')[0];
    }
    return null;
  });
  
  const [activeFilter, setActiveFilter] = useState<string | null>(null);

  // Group events by date
  const eventsByDate = useMemo(() => {
    const grouped: Record<string, TeslaCamEvent[]> = {};
    events.forEach(evt => {
      const dateStr = evt.timestamp.split('_')[0];
      if (!grouped[dateStr]) grouped[dateStr] = [];
      grouped[dateStr].push(evt);
    });
    return grouped;
  }, [events]);

  // Get detected badge types
  const detectedBadgeTypes = useMemo(() => {
    const types = new Set<string>();
    classifications.forEach(badges => {
      badges.forEach(b => types.add(b.label));
    });
    return types;
  }, [classifications]);

  // Filter events for selected date
  const dayEvents = useMemo(() => {
    if (!selectedDate) return [];
    const dateEvents = eventsByDate[selectedDate] || [];
    
    if (!activeFilter) return dateEvents;
    
    return dateEvents.filter(evt => {
      const badges = classifications.get(evt.timestamp);
      return badges?.some(b => b.label === activeFilter);
    });
  }, [selectedDate, eventsByDate, activeFilter, classifications]);

  const navMonth = (dir: number) => {
    setCurrentMonth(prev => {
      const next = new Date(prev);
      next.setMonth(next.getMonth() + dir);
      return next;
    });
  };

  // Render calendar grid
  const renderCalendar = () => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startDay = firstDay.getDay();

    const cells = [];
    
    // Empty cells before first day
    for (let i = 0; i < startDay; i++) {
      cells.push(<div key={`empty-${i}`} className="h-8" />);
    }

    // Day cells
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const dayEventCount = eventsByDate[dateStr]?.length || 0;
      const isSelected = selectedDate === dateStr;
      
      cells.push(
        <button
          key={d}
          onClick={() => dayEventCount > 0 && setSelectedDate(dateStr)}
          disabled={dayEventCount === 0}
          className={cn(
            'h-8 w-8 text-sm rounded-md transition-colors',
            isSelected && 'bg-primary text-primary-foreground',
            !isSelected && dayEventCount > 0 && 'hover:bg-accent',
            dayEventCount === 0 && 'text-muted-foreground/50',
            dayEventCount > 10 && !isSelected && 'bg-red-500/20',
            dayEventCount > 4 && dayEventCount <= 10 && !isSelected && 'bg-yellow-500/20',
            dayEventCount > 0 && dayEventCount <= 4 && !isSelected && 'bg-green-500/20',
          )}
        >
          {d}
        </button>
      );
    }

    return cells;
  };

  const renderBadges = (badges: EventBadge[] | undefined) => {
    if (!badges || badges.length === 0) {
      return <span className="text-muted-foreground">—</span>;
    }
    return badges.map((b, i) => {
      const config = BADGE_CONFIG[b.label];
      return (
        <Tooltip key={i}>
          <TooltipTrigger asChild>
            <span
              style={{ 
                color: b.color,
                backgroundColor: `${b.color}22`,
              }}
              className="p-1 rounded text-xs inline-flex items-center justify-center"
            >
              {config?.icon || b.icon}
            </span>
          </TooltipTrigger>
          <TooltipContent side="top">
            <p className="font-medium">{b.label}</p>
            {config && <p className="text-xs text-muted-foreground">{config.description}</p>}
          </TooltipContent>
        </Tooltip>
      );
    });
  };

  return (
    <Card className="flex flex-col h-full">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm flex items-center justify-between">
          <Button variant="ghost" size="icon" onClick={() => navMonth(-1)}>
            <IconChevronLeft className="h-4 w-4" />
          </Button>
          <span>{MONTH_NAMES[currentMonth.getMonth()]} {currentMonth.getFullYear()}</span>
          <Button variant="ghost" size="icon" onClick={() => navMonth(1)}>
            <IconChevronRight className="h-4 w-4" />
          </Button>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex-1 flex flex-col gap-3 overflow-hidden">
        {/* Calendar Grid */}
        <div className="grid grid-cols-7 gap-1 text-center">
          {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, i) => (
            <div key={i} className="text-xs text-muted-foreground font-medium h-6">
              {day}
            </div>
          ))}
          {renderCalendar()}
        </div>

        {/* Filter Bar */}
        {selectedDate && (
          <div className="flex flex-wrap gap-1">
            {ALL_BADGE_TYPES.map(badge => {
              const isDetected = detectedBadgeTypes.has(badge.label);
              const isActive = activeFilter === badge.label;
              const config = BADGE_CONFIG[badge.label];
              
              return (
                <Tooltip key={badge.label}>
                  <TooltipTrigger asChild>
                    <button
                      onClick={() => isDetected && setActiveFilter(isActive ? null : badge.label)}
                      disabled={!isDetected}
                      className={cn(
                        'p-2 rounded transition-all',
                        isActive && 'ring-2 ring-primary',
                        isDetected ? 'opacity-100' : 'opacity-30'
                      )}
                      style={{ 
                        backgroundColor: `${badge.color}22`,
                        color: badge.color,
                      }}
                    >
                      {config?.icon || badge.icon}
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">
                    <p className="font-medium">{badge.label}</p>
                    {config && <p className="text-xs text-muted-foreground max-w-48">{config.description}</p>}
                    {!isDetected && <p className="text-xs text-muted-foreground italic">Not detected in analyzed events</p>}
                  </TooltipContent>
                </Tooltip>
              );
            })}
            {activeFilter && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setActiveFilter(null)}
                className="h-8 px-2"
              >
                ✕
              </Button>
            )}
          </div>
        )}

        {/* Event List */}
        <ScrollArea className="flex-1">
          <div className="space-y-1">
            {dayEvents.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-4">
                {selectedDate ? 'No events' : 'Select a date'}
              </p>
            )}
            {dayEvents.map(evt => {
              const timePart = evt.timestamp.split('_')[1].replace(/-/g, ':');
              const isSelected = selectedEvent?.timestamp === evt.timestamp;
              const badges = classifications.get(evt.timestamp);
              
              return (
                <button
                  key={evt.timestamp}
                  onClick={() => onSelectEvent(evt)}
                  className={cn(
                    'w-full text-left px-3 py-2 rounded-md text-sm transition-colors flex items-center justify-between gap-2',
                    isSelected 
                      ? 'bg-primary text-primary-foreground' 
                      : 'hover:bg-accent'
                  )}
                >
                  <span className="font-mono">{timePart}</span>
                  <span className="flex items-center gap-1">
                    {badges ? (
                      renderBadges(badges)
                    ) : (
                      <IconLoader2 className="h-3 w-3 animate-spin text-muted-foreground" />
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
