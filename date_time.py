import tkinter as tk
from tkinter import ttk, messagebox, font
from datetime import datetime, date, timedelta
import calendar
import json
import os
from threading import Thread
import time
import winsound

class RoundedButton(tk.Canvas):
    def __init__(self, parent, text="", command=None, width=100, height=40, 
                 bg='#3B82F6', hover_bg='#2563EB', fg='white', font=('Segoe UI', 10), **kwargs):
        super().__init__(parent, width=width, height=height, 
                        bg=parent['bg'], highlightthickness=0, **kwargs)
        
        self.command = command
        self.text = text
        self.bg = bg
        self.hover_bg = hover_bg
        self.fg = fg
        self.font = font
        self.width = width
        self.height = height
        
        # Draw rounded rectangle
        self.rect = self.create_rounded_rect(2, 2, width-2, height-2, 15, fill=bg, outline="")
        self.text_id = self.create_text(width/2, height/2, text=text, fill=fg, font=font)
        
        # Bind events
        self.bind("<Enter>", self.on_enter)
        self.bind("<Leave>", self.on_leave)
        self.bind("<Button-1>", self.on_click)
        self.config(cursor='hand2')
    
    def create_rounded_rect(self, x1, y1, x2, y2, radius, **kwargs):
        points = []
        for x, y in [(x1, y1 + radius), (x1, y1), (x1 + radius, y1),
                     (x2 - radius, y1), (x2, y1), (x2, y1 + radius),
                     (x2, y2 - radius), (x2, y2), (x2 - radius, y2),
                     (x1 + radius, y2), (x1, y2), (x1, y2 - radius)]:
            points.extend([x, y])
        return self.create_polygon(points, smooth=True, **kwargs)
    
    def on_enter(self, e):
        self.itemconfig(self.rect, fill=self.hover_bg)
    
    def on_leave(self, e):
        self.itemconfig(self.rect, fill=self.bg)
    
    def on_click(self, e):
        if self.command:
            self.command()

class ModernButton(tk.Button):
    def __init__(self, parent, **kwargs):
        # Extract custom styling parameters
        self.default_bg = kwargs.pop('bg', '#3B82F6')
        self.hover_bg = kwargs.pop('hover_bg', '#2563EB')
        self.active_bg = kwargs.pop('active_bg', '#1D4ED8')
        
        # Modern button defaults with rounded appearance
        kwargs['relief'] = 'flat'
        kwargs['bg'] = self.default_bg
        kwargs['fg'] = kwargs.get('fg', 'white')
        kwargs['font'] = kwargs.get('font', ('Segoe UI', 10))
        kwargs['cursor'] = 'hand2'
        kwargs['borderwidth'] = 0
        kwargs['padx'] = kwargs.get('padx', 20)
        kwargs['pady'] = kwargs.get('pady', 10)
        
        super().__init__(parent, **kwargs)
        
        # Bind hover effects
        self.bind('<Enter>', self.on_enter)
        self.bind('<Leave>', self.on_leave)
        self.bind('<ButtonPress-1>', self.on_press)
        self.bind('<ButtonRelease-1>', self.on_release)
    
    def on_enter(self, e):
        self['bg'] = self.hover_bg
    
    def on_leave(self, e):
        self['bg'] = self.default_bg
    
    def on_press(self, e):
        self['bg'] = self.active_bg
    
    def on_release(self, e):
        self['bg'] = self.hover_bg

class ClockApp(tk.Tk):
    def __init__(self):
        super().__init__()
        self.title("Clock & Calendar")
        self.geometry("1200x700")
        
        # Define modern color scheme
        self.colors = {
            'bg': '#F8FAFC',  # Light gray background
            'card_bg': '#FFFFFF',  # White cards
            'card_shadow': '#E2E8F0',
            'primary': '#3B82F6',  # Blue
            'primary_hover': '#2563EB',
            'primary_light': '#DBEAFE',
            'success': '#10B981',  # Green
            'success_hover': '#059669',
            'warning': '#F59E0B',  # Amber
            'warning_hover': '#D97706',
            'danger': '#EF4444',  # Red
            'danger_hover': '#DC2626',
            'text': '#1E293B',  # Dark gray text
            'text_secondary': '#64748B',  # Medium gray
            'text_light': '#94A3B8',
            'border': '#E2E8F0',
            'calendar_today': '#DBEAFE',
            'calendar_alarm': '#FEF3C7',
            'calendar_hover': '#F1F5F9'
        }
        
        self.configure(bg=self.colors['bg'])
        
        # Configure styles
        self.configure_styles()
        
        self.alarms_file = "alarms.json"
        self.alarms = self.load_alarms()
        self.selected_date = None
        
        # Main container with padding
        main_container = tk.Frame(self, bg=self.colors['bg'])
        main_container.pack(fill="both", expand=True, padx=15, pady=15)
        
        # Create grid layout - 3 columns for better space usage
        main_container.grid_columnconfigure(0, weight=2)  # Calendar gets more space
        main_container.grid_columnconfigure(1, weight=2)  # Alarms
        main_container.grid_columnconfigure(2, weight=1)  # Clock
        main_container.grid_rowconfigure(0, weight=1)
        
        # Calendar card (left)
        calendar_card = self.create_card(main_container)
        calendar_card.grid(row=0, column=0, sticky="nsew", padx=(5, 5), pady=5)
        
        self.create_calendar_section(calendar_card)
        
        # Alarms card (middle)
        alarms_card = self.create_card(main_container)
        alarms_card.grid(row=0, column=1, sticky="nsew", padx=5, pady=5)
        
        self.create_alarms_section(alarms_card)
        
        # Clock card (right)
        clock_card = self.create_card(main_container)
        clock_card.grid(row=0, column=2, sticky="nsew", padx=(5, 5), pady=5)
        
        self.create_clock_section(clock_card)
        
        self.update_clock()
        
        # Start alarm checker thread
        self.alarm_thread = Thread(target=self.check_alarms, daemon=True)
        self.alarm_thread.start()
    
    def configure_styles(self):
        style = ttk.Style()
        style.theme_use('clam')
        
        # Configure ttk widgets
        style.configure('Title.TLabel', font=('Segoe UI', 16, 'bold'))
        style.configure('Modern.TCombobox', 
                       fieldbackground='white', 
                       borderwidth=1,
                       relief='flat')
        style.map('Modern.TCombobox', 
                 fieldbackground=[('readonly', 'white')])
    
    def create_card(self, parent):
        """Create a modern card with rounded appearance"""
        # Card frame with border - simulating rounded corners with padding
        card = tk.Frame(parent, 
                       bg=self.colors['card_bg'],
                       relief='solid',
                       borderwidth=1,
                       highlightbackground=self.colors['border'],
                       highlightthickness=0)
        
        return card
    
    def create_clock_section(self, parent):
        # Clock container with padding
        clock_container = tk.Frame(parent, bg=self.colors['card_bg'])
        clock_container.pack(fill="both", expand=True, padx=20, pady=15)
        
        # Title
        tk.Label(clock_container, text="Clock", 
                font=('Segoe UI', 18, 'bold'),
                fg=self.colors['text'],
                bg=self.colors['card_bg']).pack(pady=(0, 10))
        
        # Date label
        self.date_label = tk.Label(clock_container, 
                                  font=('Segoe UI', 11),
                                  fg=self.colors['text_secondary'],
                                  bg=self.colors['card_bg'])
        self.date_label.pack(pady=(0, 15))
        
        # Time display - vertical layout
        # Hours and minutes
        time_frame = tk.Frame(clock_container, bg=self.colors['card_bg'])
        time_frame.pack()
        
        self.clock_label = tk.Label(time_frame, 
                                   font=('Segoe UI Light', 48),
                                   fg=self.colors['text'],
                                   bg=self.colors['card_bg'])
        self.clock_label.pack(side="left")
        
        self.colon_label = tk.Label(time_frame,
                                   text=":",
                                   font=('Segoe UI Light', 48),
                                   fg=self.colors['text'],
                                   bg=self.colors['card_bg'])
        self.colon_label.pack(side="left")
        
        self.minute_label = tk.Label(time_frame,
                                    font=('Segoe UI Light', 48),
                                    fg=self.colors['text'],
                                    bg=self.colors['card_bg'])
        self.minute_label.pack(side="left")
        
        # Seconds and AM/PM
        sub_time_frame = tk.Frame(clock_container, bg=self.colors['card_bg'])
        sub_time_frame.pack(pady=(5, 0))
        
        self.seconds_label = tk.Label(sub_time_frame,
                                     font=('Segoe UI Light', 20),
                                     fg=self.colors['text_secondary'],
                                     bg=self.colors['card_bg'])
        self.seconds_label.pack(side="left")
        
        self.ampm_label = tk.Label(sub_time_frame,
                                  font=('Segoe UI', 14, 'bold'),
                                  fg=self.colors['primary'],
                                  bg=self.colors['card_bg'])
        self.ampm_label.pack(side="left", padx=(10, 0))
    
    def create_calendar_section(self, parent):
        # Title
        title_frame = tk.Frame(parent, bg=self.colors['card_bg'])
        title_frame.pack(fill="x", padx=20, pady=(15, 10))
        
        tk.Label(title_frame, text="Calendar", 
                font=('Segoe UI', 18, 'bold'),
                fg=self.colors['text'],
                bg=self.colors['card_bg']).pack(side="left")
        
        # Calendar controls
        controls_frame = tk.Frame(parent, bg=self.colors['card_bg'])
        controls_frame.pack(pady=8)
        
        self.current_date = datetime.now()
        self.month = self.current_date.month
        self.year = self.current_date.year
        
        # Navigation buttons
        prev_btn = RoundedButton(controls_frame, text="◀", width=40, height=35,
                                bg=self.colors['primary'],
                                hover_bg=self.colors['primary_hover'],
                                command=self.prev_month)
        prev_btn.pack(side="left", padx=5)
        
        self.month_label = tk.Label(controls_frame, 
                                   font=('Segoe UI', 14, 'bold'),
                                   fg=self.colors['text'],
                                   bg=self.colors['card_bg'],
                                   width=20)
        self.month_label.pack(side="left", padx=20)
        
        next_btn = RoundedButton(controls_frame, text="▶", width=40, height=35,
                                bg=self.colors['primary'],
                                hover_bg=self.colors['primary_hover'],
                                command=self.next_month)
        next_btn.pack(side="left", padx=5)
        
        # Calendar grid
        self.calendar_frame = tk.Frame(parent, bg=self.colors['card_bg'])
        self.calendar_frame.pack(padx=20, pady=8)
        
        self.calendar_grid = tk.Frame(self.calendar_frame, bg=self.colors['card_bg'])
        self.calendar_grid.pack()
        
        # Instructions
        tk.Label(parent, text="Click any date to set an alarm", 
                font=('Segoe UI', 10, 'italic'),
                fg=self.colors['text_secondary'],
                bg=self.colors['card_bg']).pack(pady=(0, 15))
        
        self.update_calendar()
    
    def update_calendar(self):
        # Clear existing calendar
        for widget in self.calendar_grid.winfo_children():
            widget.destroy()
        
        # Update month label
        self.month_label.config(text=f"{calendar.month_name[self.month]} {self.year}")
        
        # Day headers
        days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
        for i, day in enumerate(days):
            label = tk.Label(self.calendar_grid, text=day, 
                           font=('Segoe UI', 10, 'bold'),
                           fg=self.colors['text_secondary'],
                           bg=self.colors['card_bg'],
                           width=6)
            label.grid(row=0, column=i, padx=2, pady=5)
        
        # Get calendar data
        cal = calendar.monthcalendar(self.year, self.month)
        
        # Create day buttons
        for week_num, week in enumerate(cal, start=1):
            for day_num, day in enumerate(week):
                if day == 0:
                    continue
                
                # Check if this day has alarms
                day_date = date(self.year, self.month, day)
                has_alarm = any(alarm['date'] == day_date.isoformat() for alarm in self.alarms)
                
                # Determine button style
                is_today = (self.year == self.current_date.year and 
                           self.month == self.current_date.month and 
                           day == self.current_date.day)
                
                if is_today:
                    bg_color = self.colors['primary']
                    fg_color = 'white'
                elif has_alarm:
                    bg_color = self.colors['calendar_alarm']
                    fg_color = self.colors['text']
                else:
                    bg_color = self.colors['card_bg']
                    fg_color = self.colors['text']
                
                btn = tk.Button(self.calendar_grid, text=str(day),
                               width=5, height=2,
                               bg=bg_color, fg=fg_color,
                               font=('Segoe UI', 10),
                               relief='flat',
                               cursor='hand2',
                               bd=0,
                               padx=8, pady=5,
                               command=lambda d=day: self.select_date(d))
                btn.grid(row=week_num, column=day_num, padx=3, pady=3)
                
                # Hover effect
                btn.bind('<Enter>', lambda e, b=btn, is_today=is_today, has_alarm=has_alarm: 
                        self.on_calendar_hover(e, b, is_today, has_alarm))
                btn.bind('<Leave>', lambda e, b=btn, is_today=is_today, has_alarm=has_alarm: 
                        self.on_calendar_leave(e, b, is_today, has_alarm))
    
    def on_calendar_hover(self, event, button, is_today, has_alarm):
        if not is_today and not has_alarm:
            button.config(bg=self.colors['calendar_hover'])
    
    def on_calendar_leave(self, event, button, is_today, has_alarm):
        if is_today:
            button.config(bg=self.colors['primary'], fg='white')
        elif has_alarm:
            button.config(bg=self.colors['calendar_alarm'])
        else:
            button.config(bg=self.colors['card_bg'])
    
    def prev_month(self):
        if self.month == 1:
            self.month = 12
            self.year -= 1
        else:
            self.month -= 1
        self.update_calendar()
    
    def next_month(self):
        if self.month == 12:
            self.month = 1
            self.year += 1
        else:
            self.month += 1
        self.update_calendar()
    
    def select_date(self, day):
        self.selected_date = date(self.year, self.month, day)
        self.show_alarm_dialog()
    
    def show_alarm_dialog(self, alarm_to_edit=None):
        dialog = tk.Toplevel(self)
        dialog.title("Set Alarm" if not alarm_to_edit else "Edit Alarm")
        dialog.geometry("400x350")
        dialog.configure(bg=self.colors['card_bg'])
        dialog.transient(self)
        dialog.grab_set()
        
        # Center the dialog
        dialog.update_idletasks()
        x = (dialog.winfo_screenwidth() // 2) - (dialog.winfo_width() // 2)
        y = (dialog.winfo_screenheight() // 2) - (dialog.winfo_height() // 2)
        dialog.geometry(f"+{x}+{y}")
        
        # If editing, extract date from alarm
        if alarm_to_edit:
            self.selected_date = datetime.fromisoformat(alarm_to_edit['date']).date()
        
        # Title
        title_frame = tk.Frame(dialog, bg=self.colors['card_bg'])
        title_frame.pack(fill="x", padx=30, pady=(30, 20))
        
        tk.Label(title_frame, 
                text=f"{self.selected_date.strftime('%B %d, %Y')}", 
                font=('Segoe UI', 16, 'bold'),
                fg=self.colors['text'],
                bg=self.colors['card_bg']).pack()
        
        # Time selection frame
        time_container = tk.Frame(dialog, bg=self.colors['card_bg'])
        time_container.pack(pady=20)
        
        time_frame = tk.Frame(time_container, bg=self.colors['card_bg'])
        time_frame.pack()
        
        # Extract time if editing
        if alarm_to_edit:
            time_parts = alarm_to_edit['time'].split(':')
            hour = int(time_parts[0])
            minute = int(time_parts[1])
            
            if hour == 0:
                display_hour = 12
                ampm = "AM"
            elif hour == 12:
                display_hour = 12
                ampm = "PM"
            elif hour > 12:
                display_hour = hour - 12
                ampm = "PM"
            else:
                display_hour = hour
                ampm = "AM"
        else:
            display_hour = 12
            minute = 0
            ampm = "AM"
        
        # Time inputs with modern styling
        tk.Label(time_frame, text="Time:", font=('Segoe UI', 12),
                fg=self.colors['text'], bg=self.colors['card_bg']).grid(row=0, column=0, padx=(0, 10))
        
        # Hour
        hour_var = tk.StringVar(value=str(display_hour))
        hour_spin = tk.Spinbox(time_frame, from_=1, to=12, width=3, 
                              textvariable=hour_var,
                              font=('Segoe UI', 14),
                              relief='flat',
                              highlightthickness=1,
                              highlightbackground=self.colors['border'])
        hour_spin.grid(row=0, column=1, padx=5)
        
        tk.Label(time_frame, text=":", font=('Segoe UI', 14, 'bold'),
                fg=self.colors['text'], bg=self.colors['card_bg']).grid(row=0, column=2)
        
        # Minute
        minute_var = tk.StringVar(value=f"{minute:02d}")
        minute_spin = tk.Spinbox(time_frame, from_=0, to=59, width=3, 
                                format="%02.0f", textvariable=minute_var,
                                font=('Segoe UI', 14),
                                relief='flat',
                                highlightthickness=1,
                                highlightbackground=self.colors['border'])
        minute_spin.grid(row=0, column=3, padx=5)
        
        # AM/PM
        ampm_var = tk.StringVar(value=ampm)
        ampm_combo = ttk.Combobox(time_frame, values=["AM", "PM"], width=5, 
                                  textvariable=ampm_var, state="readonly",
                                  font=('Segoe UI', 12),
                                  style='Modern.TCombobox')
        ampm_combo.grid(row=0, column=4, padx=(10, 0))
        
        # Message input
        message_frame = tk.Frame(dialog, bg=self.colors['card_bg'])
        message_frame.pack(fill="x", padx=30, pady=20)
        
        tk.Label(message_frame, text="Message:", font=('Segoe UI', 12),
                fg=self.colors['text'], bg=self.colors['card_bg']).pack(anchor="w", pady=(0, 5))
        
        message_entry = tk.Entry(message_frame, font=('Segoe UI', 11), width=35,
                               relief='flat', highlightthickness=1,
                               highlightbackground=self.colors['border'])
        message_entry.pack(fill="x", ipady=5)
        message_entry.insert(0, alarm_to_edit['message'] if alarm_to_edit else "Alarm!")
        
        # Buttons
        button_frame = tk.Frame(dialog, bg=self.colors['card_bg'])
        button_frame.pack(pady=30)
        
        def save_alarm():
            hour = int(hour_var.get())
            minute = int(minute_var.get())
            ampm = ampm_var.get()
            
            # Convert to 24-hour format
            if ampm == "PM" and hour != 12:
                hour += 12
            elif ampm == "AM" and hour == 12:
                hour = 0
            
            alarm_time = f"{hour:02d}:{minute:02d}:00"
            message = message_entry.get()
            
            if alarm_to_edit:
                # Remove old alarm
                self.alarms.remove(alarm_to_edit)
            
            self.add_alarm(self.selected_date.isoformat(), alarm_time, message)
            self.update_calendar()
            self.update_alarms_list()
            dialog.destroy()
        
        save_btn = RoundedButton(button_frame, text="Save Alarm", 
                               width=120, height=40,
                               bg=self.colors['success'],
                               hover_bg=self.colors['success_hover'],
                               command=save_alarm)
        save_btn.pack(side="left", padx=5)
        
        cancel_btn = RoundedButton(button_frame, text="Cancel",
                                 width=120, height=40,
                                 bg=self.colors['text_secondary'],
                                 hover_bg='#4B5563',
                                 command=dialog.destroy)
        cancel_btn.pack(side="left", padx=5)
    
    def create_alarms_section(self, parent):
        # Title
        title_frame = tk.Frame(parent, bg=self.colors['card_bg'])
        title_frame.pack(fill="x", padx=20, pady=(15, 10))
        
        tk.Label(title_frame, text="Alarms", 
                font=('Segoe UI', 18, 'bold'),
                fg=self.colors['text'],
                bg=self.colors['card_bg']).pack(side="left")
        
        # Alarms list container
        list_container = tk.Frame(parent, bg=self.colors['card_bg'])
        list_container.pack(fill="both", expand=True, padx=20, pady=8)
        
        # Scrollbar styling
        scrollbar = tk.Scrollbar(list_container, width=12)
        scrollbar.pack(side="right", fill="y")
        
        # Listbox with modern styling
        self.alarms_listbox = tk.Listbox(list_container, 
                                        yscrollcommand=scrollbar.set,
                                        font=('Segoe UI', 11),
                                        bg='white',
                                        fg=self.colors['text'],
                                        selectbackground=self.colors['primary'],
                                        selectforeground='white',
                                        relief='flat',
                                        highlightthickness=1,
                                        highlightbackground=self.colors['border'],
                                        activestyle='none')
        self.alarms_listbox.pack(side="left", fill="both", expand=True)
        scrollbar.config(command=self.alarms_listbox.yview)
        
        # Buttons frame
        buttons_frame = tk.Frame(parent, bg=self.colors['card_bg'])
        buttons_frame.pack(fill="x", padx=20, pady=(8, 15))
        
        # Center the buttons
        button_container = tk.Frame(buttons_frame, bg=self.colors['card_bg'])
        button_container.pack()
        
        edit_btn = RoundedButton(button_container, text="Edit", width=80, height=35,
                                bg=self.colors['warning'],
                                hover_bg=self.colors['warning_hover'],
                                command=self.modify_selected_alarm)
        edit_btn.pack(side="left", padx=4)
        
        delete_btn = RoundedButton(button_container, text="Delete", width=80, height=35,
                                  bg=self.colors['danger'],
                                  hover_bg=self.colors['danger_hover'],
                                  command=self.delete_selected_alarm)
        delete_btn.pack(side="left", padx=4)
        
        test_btn = RoundedButton(button_container, text="Test", width=80, height=35,
                                bg=self.colors['text_secondary'],
                                hover_bg='#4B5563',
                                command=self.create_test_alarm)
        test_btn.pack(side="left", padx=4)
        
        # Double-click to modify
        self.alarms_listbox.bind("<Double-Button-1>", lambda e: self.modify_selected_alarm())
        
        self.update_alarms_list()
    
    def update_alarms_list(self):
        self.alarms_listbox.delete(0, tk.END)
        
        # Sort alarms by date and time
        sorted_alarms = sorted(self.alarms, key=lambda x: (x['date'], x['time']))
        
        for i, alarm in enumerate(sorted_alarms):
            date_obj = datetime.fromisoformat(alarm['date'])
            time_parts = alarm['time'].split(':')
            hour = int(time_parts[0])
            minute = int(time_parts[1])
            
            # Convert to 12-hour format for display
            if hour == 0:
                display_time = f"12:{minute:02d} AM"
            elif hour == 12:
                display_time = f"12:{minute:02d} PM"
            elif hour > 12:
                display_time = f"{hour-12}:{minute:02d} PM"
            else:
                display_time = f"{hour}:{minute:02d} AM"
            
            # Format display text
            display_text = f"  {date_obj.strftime('%b %d, %Y')}  •  {display_time}  •  {alarm['message']}"
            self.alarms_listbox.insert(tk.END, display_text)
            
            # Color code based on status
            today = date.today()
            alarm_date = date_obj.date()
            if alarm_date < today:
                self.alarms_listbox.itemconfig(i, fg=self.colors['text_secondary'])
            elif alarm_date == today:
                self.alarms_listbox.itemconfig(i, fg=self.colors['danger'])
    
    def modify_selected_alarm(self):
        selection = self.alarms_listbox.curselection()
        if selection:
            index = selection[0]
            sorted_alarms = sorted(self.alarms, key=lambda x: (x['date'], x['time']))
            alarm_to_edit = sorted_alarms[index]
            self.show_alarm_dialog(alarm_to_edit)
    
    def delete_selected_alarm(self):
        selection = self.alarms_listbox.curselection()
        if selection:
            index = selection[0]
            sorted_alarms = sorted(self.alarms, key=lambda x: (x['date'], x['time']))
            alarm_to_delete = sorted_alarms[index]
            
            # Custom confirmation dialog
            if messagebox.askyesno("Delete Alarm", 
                                 "Are you sure you want to delete this alarm?",
                                 icon='warning'):
                self.alarms.remove(alarm_to_delete)
                self.save_alarms()
                self.update_alarms_list()
                self.update_calendar()
    
    def create_test_alarm(self):
        # Create an alarm 1 minute from now
        test_time = datetime.now() + timedelta(minutes=1)
        test_date = test_time.date().isoformat()
        test_time_str = test_time.strftime("%H:%M:00")
        
        self.add_alarm(test_date, test_time_str, "Quick Test Alarm! ⚡")
        self.update_alarms_list()
        self.update_calendar()
        
        messagebox.showinfo("Quick Alarm Set", 
                          f"⚡ Alarm set for {test_time.strftime('%#I:%M %p')}\n"
                          "It will trigger in about 1 minute!",
                          icon='info')
    
    def add_alarm(self, date, time, message):
        self.alarms.append({
            'date': date,
            'time': time,
            'message': message
        })
        self.save_alarms()
    
    def load_alarms(self):
        if os.path.exists(self.alarms_file):
            try:
                with open(self.alarms_file, 'r') as f:
                    return json.load(f)
            except:
                return []
        return []
    
    def save_alarms(self):
        with open(self.alarms_file, 'w') as f:
            json.dump(self.alarms, f, indent=2)
    
    def check_alarms(self):
        triggered_alarms = set()
        
        while True:
            now = datetime.now()
            current_date = now.date().isoformat()
            current_time = now.strftime("%H:%M")
            
            for alarm in self.alarms[:]:
                alarm_key = f"{alarm['date']}_{alarm['time']}"
                alarm_time_hm = alarm['time'][:5]
                
                if (alarm['date'] == current_date and 
                    alarm_time_hm == current_time and 
                    alarm_key not in triggered_alarms):
                    
                    triggered_alarms.add(alarm_key)
                    self.show_alarm_notification(alarm)
                    self.alarms.remove(alarm)
                    self.save_alarms()
                    self.after(0, self.update_alarms_list)
                    self.after(0, self.update_calendar)
            
            # Clean up old triggered alarms from the set
            current_datetime = f"{current_date}_{current_time}"
            triggered_alarms = {key for key in triggered_alarms if key >= current_datetime}
            
            time.sleep(1)
    
    def show_alarm_notification(self, alarm):
        def show_message():
            # Create modern alarm dialog
            alarm_dialog = tk.Toplevel(self)
            alarm_dialog.title("ALARM")
            alarm_dialog.geometry("500x450")  # Made bigger to accommodate icons
            alarm_dialog.configure(bg=self.colors['card_bg'])
            alarm_dialog.transient(self)
            alarm_dialog.grab_set()
            
            # Center and make topmost
            alarm_dialog.update_idletasks()
            x = (alarm_dialog.winfo_screenwidth() // 2) - (alarm_dialog.winfo_width() // 2)
            y = (alarm_dialog.winfo_screenheight() // 2) - (alarm_dialog.winfo_height() // 2)
            alarm_dialog.geometry(f"+{x}+{y}")
            alarm_dialog.attributes('-topmost', True)
            alarm_dialog.focus_force()
            
            # Content frame
            content_frame = tk.Frame(alarm_dialog, bg=self.colors['card_bg'])
            content_frame.pack(fill="both", expand=True, padx=30, pady=30)
            
            # Alarm icon
            tk.Label(content_frame, text="⏰", font=('Segoe UI', 60),
                    bg=self.colors['card_bg']).pack(pady=(0, 20))
            
            # Time display
            current_time = datetime.now().strftime("%#I:%M %p")
            tk.Label(content_frame, text=current_time, 
                    font=('Segoe UI', 28, 'bold'),
                    fg=self.colors['text'],
                    bg=self.colors['card_bg']).pack()
            
            # Alarm message
            tk.Label(content_frame, text=alarm['message'], 
                    font=('Segoe UI', 14),
                    fg=self.colors['text'],
                    bg=self.colors['card_bg'],
                    wraplength=400).pack(pady=20)
            
            # Buttons frame
            button_frame = tk.Frame(content_frame, bg=self.colors['card_bg'])
            button_frame.pack(pady=(20, 0))
            
            # Sound control
            sound_playing = [True]
            
            def play_alarm_sound():
                while sound_playing[0]:
                    try:
                        winsound.PlaySound("SystemExclamation", winsound.SND_ALIAS)
                        time.sleep(2)
                    except:
                        time.sleep(2)
            
            def stop_sound():
                sound_playing[0] = False
            
            # Snooze function
            def snooze_alarm(minutes):
                snooze_time = datetime.now() + timedelta(minutes=minutes)
                new_date = snooze_time.date().isoformat()
                new_time = snooze_time.strftime("%H:%M:00")
                
                self.add_alarm(new_date, new_time, f"[Snoozed] {alarm['message']}")
                self.update_alarms_list()
                self.update_calendar()
                
                alarm_dialog.destroy()
                stop_sound()
            
            def dismiss_alarm():
                alarm_dialog.destroy()
                stop_sound()
            
            # Start sound
            sound_thread = Thread(target=play_alarm_sound, daemon=True)
            sound_thread.start()
            
            # Snooze buttons with modern styling
            snooze_frame = tk.Frame(button_frame, bg=self.colors['card_bg'])
            snooze_frame.pack(side="left", padx=(0, 25))
            
            tk.Label(snooze_frame, text="Snooze:", font=('Segoe UI', 11),
                    fg=self.colors['text_secondary'], bg=self.colors['card_bg']).pack(pady=(0, 8))
            
            snooze_buttons_frame = tk.Frame(snooze_frame, bg=self.colors['card_bg'])
            snooze_buttons_frame.pack()
            
            for minutes in [5, 10, 15]:
                snooze_btn = RoundedButton(snooze_buttons_frame, 
                                         text=f"{minutes}m",
                                         width=50, height=30,
                                         bg=self.colors['primary'],
                                         hover_bg=self.colors['primary_hover'],
                                         font=('Segoe UI', 9),
                                         command=lambda m=minutes: snooze_alarm(m))
                snooze_btn.pack(side="left", padx=3)
            
            # Dismiss button
            dismiss_btn = RoundedButton(button_frame, text="Dismiss",
                                      width=100, height=40,
                                      bg=self.colors['success'],
                                      hover_bg=self.colors['success_hover'],
                                      font=('Segoe UI', 12, 'bold'),
                                      command=dismiss_alarm)
            dismiss_btn.pack(side="left")
            
            # Handle window close
            alarm_dialog.protocol("WM_DELETE_WINDOW", dismiss_alarm)
            
            # Subtle pulse effect
            def pulse():
                if alarm_dialog.winfo_exists() and sound_playing[0]:
                    alarm_dialog.attributes('-alpha', 0.95)
                    alarm_dialog.after(500, lambda: alarm_dialog.attributes('-alpha', 1.0) if alarm_dialog.winfo_exists() else None)
                    alarm_dialog.after(1000, pulse)
            
            pulse()
        
        self.after(0, show_message)
    
    def update_clock(self):
        now = datetime.now()
        
        # Update date
        self.date_label.config(text=now.strftime("%a, %b %d, %Y"))
        
        # Update time
        hour = now.strftime("%#I")
        minute = now.strftime("%M")
        
        self.clock_label.config(text=hour)
        self.minute_label.config(text=minute)
        
        # Update seconds
        self.seconds_label.config(text=now.strftime(":%S"))
        
        # Update AM/PM
        self.ampm_label.config(text=now.strftime("%p"))
        
        # Pulse colon
        if now.second % 2 == 0:
            self.colon_label.config(fg=self.colors['text'])
        else:
            self.colon_label.config(fg=self.colors['text_light'])
        
        self.after(1000, self.update_clock)

if __name__ == "__main__":
    app = ClockApp()
    app.mainloop()