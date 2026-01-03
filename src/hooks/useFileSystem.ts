'use client';

import { useState, useCallback, useEffect } from 'react';
import type { TeslaCamEvent } from '@/types/telemetry';

interface FileSystemState {
  events: TeslaCamEvent[];
  isLoading: boolean;
  error: string | null;
  folderName: string | null;
}

// Extend window with File System Access API types
interface FileSystemAccessWindow extends Window {
  showDirectoryPicker: () => Promise<FileSystemDirectoryHandle>;
}

// Extend FileSystemDirectoryHandle with async iterator
// Using Omit to avoid type conflicts with built-in iterator methods
interface ExtendedFileSystemDirectoryHandle extends Omit<FileSystemDirectoryHandle, 'values' | 'entries'> {
  values(): AsyncIterableIterator<FileSystemHandle>;
  entries(): AsyncIterableIterator<[string, FileSystemHandle]>;
}

const FOLDER_NAME_KEY = 'teslacam_folder_name';

export function useFileSystem() {
  const [state, setState] = useState<FileSystemState>({
    events: [],
    isLoading: false,
    error: null,
    folderName: null,
  });

  // Load folder name from localStorage on mount
  useEffect(() => {
    const savedFolderName = localStorage.getItem(FOLDER_NAME_KEY);
    if (savedFolderName) {
      setState(prev => ({ ...prev, folderName: savedFolderName }));
    }
  }, []);

  const groupFilesIntoEvents = useCallback((files: File[]): TeslaCamEvent[] => {
    const eventMap = new Map<string, TeslaCamEvent>();

    files.forEach(file => {
      // Regex to match Tesla timestamp format: YYYY-MM-DD_HH-MM-SS-[camera].mp4
      const match = file.name.match(/(\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2})(-[a-z_]+)?\.mp4/i);
      if (match) {
        const timestamp = match[1];
        
        if (!eventMap.has(timestamp)) {
          eventMap.set(timestamp, {
            timestamp,
            displayTime: timestamp
              .replace('_', ' ')
              .replace(/-/g, ':')
              .replace(/:/, '-')
              .replace(/:/, '-'),
            files: {},
          });
        }
        
        const event = eventMap.get(timestamp)!;
        
        // Identify camera role
        if (file.name.includes('front')) event.files.front = file;
        else if (file.name.includes('back')) event.files.back = file;
        else if (file.name.includes('left_repeater')) event.files.left_repeater = file;
        else if (file.name.includes('right_repeater')) event.files.right_repeater = file;
        else if (file.name.includes('left_pillar')) event.files.left_pillar = file;
        else if (file.name.includes('right_pillar')) event.files.right_pillar = file;
      }
    });

    // Sort by timestamp descending
    return Array.from(eventMap.values()).sort((a, b) => 
      b.timestamp.localeCompare(a.timestamp)
    );
  }, []);

  const openDirectory = useCallback(async () => {
    setState(prev => ({ ...prev, isLoading: true, error: null }));

    try {
      if ('showDirectoryPicker' in window) {
        const handle = await (window as unknown as FileSystemAccessWindow).showDirectoryPicker() as ExtendedFileSystemDirectoryHandle;
        const files: File[] = [];
        const folderName = handle.name;
        
        async function traverse(dirHandle: ExtendedFileSystemDirectoryHandle) {
          for await (const entry of dirHandle.values()) {
            if (entry.kind === 'file') {
              const fileHandle = entry as FileSystemFileHandle;
              if (fileHandle.name.toLowerCase().endsWith('.mp4')) {
                const file = await fileHandle.getFile();
                files.push(file);
              }
            } else if (entry.kind === 'directory') {
              await traverse(entry as ExtendedFileSystemDirectoryHandle);
            }
          }
        }

        await traverse(handle);
        const events = groupFilesIntoEvents(files);
        
        // Save folder name to localStorage
        localStorage.setItem(FOLDER_NAME_KEY, folderName);
        
        setState({ events, isLoading: false, error: null, folderName });
        return events;
      } else {
        setState(prev => ({ 
          ...prev, 
          isLoading: false, 
          error: 'File System Access API not supported. Use Chrome or Edge.' 
        }));
        return null;
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to open directory';
      setState(prev => ({ ...prev, isLoading: false, error: message }));
      return null;
    }
  }, [groupFilesIntoEvents]);

  const processFiles = useCallback((fileList: FileList) => {
    const files = Array.from(fileList).filter(f => 
      f.name.toLowerCase().endsWith('.mp4')
    );
    const events = groupFilesIntoEvents(files);
    setState(prev => ({ ...prev, events, isLoading: false, error: null }));
    return events;
  }, [groupFilesIntoEvents]);

  const clearFolder = useCallback(() => {
    localStorage.removeItem(FOLDER_NAME_KEY);
    setState({ events: [], isLoading: false, error: null, folderName: null });
  }, []);

  return {
    ...state,
    openDirectory,
    processFiles,
    clearFolder,
  };
}
