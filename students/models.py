from django.db import models


class Student(models.Model):
    student_id = models.IntegerField()
    student_name = models.CharField(max_length=100)
    branch = models.CharField(max_length=100)
    
    def __str__(self):
        return self.student_name